import type { Type } from "@nestjs/common"

/**
 * Swagger Reflect metadata keys used by `@ApiProperty` / `@ApiResponse`.
 *
 * @remarks
 * NestJS Swagger 12 is ESM-only and no longer allows deep imports such as
 * `@nestjs/swagger/dist/constants`. These string keys are part of swagger's stable
 * metadata contract (`swagger/...`) and match the package's internal `DECORATORS`.
 */
const DECORATORS = {
  API_RESPONSE: "swagger/apiResponse",
  API_MODEL_PROPERTIES: "swagger/apiModelProperties",
  API_MODEL_PROPERTIES_ARRAY: "swagger/apiModelPropertiesArray",
} as const

/**
 * A node of the whitelist tree derived from a response DTO.
 *
 * @remarks
 * - `leaf` - the value is emitted untouched (scalars, enums, `Date`, and deliberately
 *   opaque payloads declared as `type: Object` / `type: "object"`).
 * - `object` - only the listed keys survive; each is pruned with its own node.
 *
 * Array-ness is intentionally absent: {@link pruneToResponseSchema} maps arrays element-wise
 * against the same node, so `Foo`, `[Foo]` and `() => [Foo]` all collapse to one shape.
 */
export type ResponseFieldNode =
  | { kind: "leaf" }
  | { kind: "object"; fields: Map<string, ResponseFieldNode> }

const LEAF: ResponseFieldNode = { kind: "leaf" }

/**
 * Constructors that never carry `@ApiProperty` metadata and must pass through as-is.
 *
 * @remarks
 * `Object` covers the deliberate escape hatches (`@ApiProperty({ type: Object })` on
 * `Record<string, unknown>` payloads); `Date`/`BigInt`/`Buffer` are serialized by value.
 */
const OPAQUE_CONSTRUCTORS: readonly unknown[] = [
  String,
  Number,
  Boolean,
  BigInt,
  Date,
  Object,
  Array,
  Function,
  Buffer,
]

/**
 * Cache of built trees, keyed by DTO constructor.
 *
 * @remarks
 * Also the cycle breaker: a node is inserted **before** its fields are populated, so a
 * self-referential DTO resolves to the same node object instead of recursing forever.
 */
const schemaCache = new WeakMap<object, ResponseFieldNode>()

/**
 * Raw shape of the metadata `@ApiProperty` stores per property.
 */
type ApiPropertyMetadata = {
  type?: unknown
  isArray?: boolean
}

/**
 * Raw shape of the metadata `@ApiResponse` stores per status code on a route handler.
 */
type ApiResponseMetadata = Record<string, { type?: unknown } | undefined>

/**
 * Detects `@ApiProperty({ type: () => Foo })`-style lazy type thunks.
 *
 * @param value - The value held in the `type` key of the property metadata.
 *
 * @returns `true` when the value is a thunk that must be called to reach the real type.
 *
 * @remarks
 * Arrow functions have no `prototype`, which separates them from class constructors.
 * The `name === "type"` branch mirrors the heuristic `@nestjs/swagger` itself uses, so
 * a non-arrow thunk written as `function () { return Foo }` is still recognized.
 */
function isLazyTypeThunk(value: unknown): value is () => unknown {
  if (typeof value !== "function") return false

  return (value as { prototype?: unknown }).prototype === undefined || value.name === "type"
}

/**
 * Reads the property names a class registered through `@ApiProperty` / `@ApiPropertyOptional`.
 *
 * @param prototype - The prototype of the DTO class to inspect.
 *
 * @returns The declared property names, including those inherited from a parent DTO.
 *
 * @remarks
 * `@nestjs/swagger` stores the list on the prototype as `[":name", ...]`. Because its
 * decorator reads the existing list through `Reflect.getMetadata` (which walks the
 * prototype chain) before appending, a subclass prototype already holds the union of its
 * own and its parent's properties.
 */
function readDeclaredProperties(prototype: object): string[] {
  const raw: unknown = Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES_ARRAY, prototype)
  if (!Array.isArray(raw)) return []

  return raw
    .filter((key): key is string => typeof key === "string" && key.startsWith(":"))
    .map((key) => key.slice(1))
}

/**
 * Builds the whitelist tree for a response DTO constructor.
 *
 * @param target - The class referenced by `@ApiResponse({ type })` or by a nested `@ApiProperty`.
 *
 * @returns The tree node describing which keys may be emitted for that type.
 * - `{ kind: "leaf" }` - for scalars, enums and opaque types; the value passes through untouched
 * - `{ kind: "object", fields }` - for DTO classes; `fields` maps each declared property to its own node
 *
 * @example
 * ```ts
 * const node = buildResponseSchema(ReadUserOutput)
 * // node.fields.keys() -> ["count", "data"]
 * ```
 */
export function buildResponseSchema(target: unknown): ResponseFieldNode {
  if (typeof target !== "function" || OPAQUE_CONSTRUCTORS.includes(target)) return LEAF

  const constructor = target as Type<unknown>
  const cached = schemaCache.get(constructor)
  if (cached) return cached

  const prototype = constructor.prototype as object
  const properties = readDeclaredProperties(prototype)
  if (properties.length === 0) {
    schemaCache.set(constructor, LEAF)
    return LEAF
  }

  const node: ResponseFieldNode = { kind: "object", fields: new Map() }
  schemaCache.set(constructor, node)

  for (const property of properties) {
    const metadata = Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, prototype, property) as
      | ApiPropertyMetadata
      | undefined

    node.fields.set(property, resolvePropertyNode(metadata?.type))
  }

  return node
}

/**
 * Resolves the node for a single property from the `type` recorded by `@ApiProperty`.
 *
 * @param declaredType - The raw `type` metadata: a constructor, a `() => Foo` thunk, a `[Foo]`
 * tuple, or a JSON-schema string such as `"object"`.
 *
 * @returns The node describing the property's value, unwrapping thunks and array wrappers.
 */
function resolvePropertyNode(declaredType: unknown): ResponseFieldNode {
  let resolved = isLazyTypeThunk(declaredType) ? declaredType() : declaredType

  // `type: [Foo]` and `type: () => [Foo]`: array-ness is handled while pruning, so unwrap.
  if (Array.isArray(resolved)) resolved = resolved[0]

  return buildResponseSchema(resolved)
}

/**
 * Extracts the whitelist tree for the successful response of a route handler.
 *
 * @param handler - The controller method reference taken from `ExecutionContext.getHandler()`.
 *
 * @returns The tree built from the DTO of the handler's 2xx `@ApiResponse`, or `undefined`
 * when the route declares no success response backed by a class (e.g. an inline `schema`),
 * in which case the caller must leave the payload untouched.
 *
 * @remarks
 * `apiErrorResponses` registers further `@ApiResponse` entries for 4xx statuses on the same
 * handler, so the lowest 2xx status is selected rather than the only one present.
 */
export function resolveHandlerResponseSchema(handler: object): ResponseFieldNode | undefined {
  const responses = Reflect.getMetadata(DECORATORS.API_RESPONSE, handler) as
    | ApiResponseMetadata
    | undefined
  if (!responses) return undefined

  const successStatus = Object.keys(responses)
    .map(Number)
    .filter((status) => status >= 200 && status < 300)
    .sort((a, b) => a - b)[0]

  if (successStatus === undefined) return undefined

  const declaredType = responses[String(successStatus)]?.type
  if (typeof declaredType !== "function") return undefined

  return resolvePropertyNode(declaredType)
}

/**
 * Recursively strips every key that the response DTO does not declare.
 *
 * @param value - The payload returned by the route handler.
 * @param node - The whitelist tree from {@link resolveHandlerResponseSchema}.
 *
 * @returns A copy of the payload containing only declared keys. Arrays are pruned
 * element-wise, `null`/`undefined` and non-object values are returned unchanged, and keys
 * absent from the payload stay absent instead of becoming `undefined`.
 *
 * @example
 * ```ts
 * pruneToResponseSchema({ id: "1", passwordHash: "secret" }, buildResponseSchema(UserModel))
 * // -> { id: "1" }
 * ```
 */
export function pruneToResponseSchema(value: unknown, node: ResponseFieldNode): unknown {
  if (node.kind === "leaf") return value

  if (Array.isArray(value)) return value.map((item) => pruneToResponseSchema(item, node))

  if (
    value === null ||
    typeof value !== "object" ||
    value instanceof Date ||
    Buffer.isBuffer(value)
  ) {
    return value
  }

  const source = value as Record<string, unknown>
  const pruned: Record<string, unknown> = {}

  for (const [key, child] of node.fields) {
    if (!(key in source)) continue

    pruned[key] = pruneToResponseSchema(source[key], child)
  }

  return pruned
}
