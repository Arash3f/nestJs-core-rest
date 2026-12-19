/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface LoginInput {
  username: string;
  password: string;
}

export interface LoginOutput {
  /** @format jwt */
  accessToken: string;
  /** @format jwt */
  refreshToken: string;
}

export interface AppExceptionResponseDto {
  statusCode: number;
  message: string;
  persianTranslation: string;
  developerMessage?: string;
  code: number;
  errorCode?: string;
  module:
    | "AppModule"
    | "AuthModule"
    | "ConfigModule"
    | "InitModule"
    | "PrismaModule"
    | "UserModule";
  timestamp: string;
  path: string;
}

export interface RegisterInput {
  name: string;
  username: string;
  /**
   * @minLength 8
   * @maxLength 128
   */
  password: string;
}

export interface SuccessOutput {
  success: boolean;
}

export interface ChangePasswordInput {
  where: IdInput;
  data: ChangePasswordDataInput;
}

export interface IdInput {
  /**
   * @format uuid
   * @pattern ^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$
   */
  id: string;
}

export interface ChangePasswordDataInput {
  /**
   * @minLength 8
   * @maxLength 128
   */
  newPassword: string;
}

export interface ChangeMyPasswordInput {
  currentPassword: string;
  /**
   * @minLength 8
   * @maxLength 128
   */
  newPassword: string;
}

export interface RefreshTokenInput {
  /** @format jwt */
  refreshToken: string;
}

export interface RefreshTokenOutput {
  /** @format jwt */
  accessToken: string;
  /** @format jwt */
  refreshToken: string;
}

export interface UserModel {
  /**
   * @format uuid
   * @pattern ^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$
   */
  id: string;
  name: string;
  username: string;
  active: boolean;
  role: "Admin" | "Member";
  /**
   * @format date-time
   * @pattern ^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z))$
   */
  createdDate: string;
  /**
   * @format date-time
   * @pattern ^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z))$
   */
  updatedDate: string;
}

export interface UpdateMeInput {
  name?: string;
  username?: string;
}

export interface CreateUserInput {
  name: string;
  username: string;
  /**
   * @minLength 8
   * @maxLength 128
   */
  password: string;
  role: "Admin" | "Member";
}

export interface ReadUserOutput {
  count: number;
  data: UserModel[];
}

export interface UpdateUserInput {
  where: IdInput;
  data: UpdateUserDataInput;
}

export interface UpdateUserDataInput {
  username?: string;
  active?: boolean;
  role?: "Admin" | "Member";
  name?: string;
}

export interface LivenessOutput {
  status: "ok";
}

export interface HealthOutput {
  status: string;
  database: string;
  timestamp: string;
}

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  HeadersDefaults,
  ResponseType,
} from "axios";
import axios from "axios";

export type QueryParamsType = Record<string | number, any>;

export interface FullRequestParams
  extends Omit<AxiosRequestConfig, "data" | "params" | "url" | "responseType"> {
  /** set parameter to `true` for call `securityWorker` for this request */
  secure?: boolean;
  /** request path */
  path: string;
  /** content type of request body */
  type?: ContentType;
  /** query params */
  query?: QueryParamsType;
  /** format of response (i.e. response.json() -> format: "json") */
  format?: ResponseType;
  /** request body */
  body?: unknown;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown>
  extends Omit<AxiosRequestConfig, "data" | "cancelToken"> {
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<AxiosRequestConfig | void> | AxiosRequestConfig | void;
  secure?: boolean;
  format?: ResponseType;
}

export enum ContentType {
  Json = "application/json",
  JsonApi = "application/vnd.api+json",
  FormData = "multipart/form-data",
  UrlEncoded = "application/x-www-form-urlencoded",
  Text = "text/plain",
}

export class HttpClient<SecurityDataType = unknown> {
  public instance: AxiosInstance;
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private secure?: boolean;
  private format?: ResponseType;

  constructor({
    securityWorker,
    secure,
    format,
    ...axiosConfig
  }: ApiConfig<SecurityDataType> = {}) {
    this.instance = axios.create({
      ...axiosConfig,
      baseURL: axiosConfig.baseURL || "",
    });
    this.secure = secure;
    this.format = format;
    this.securityWorker = securityWorker;
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected mergeRequestParams(
    params1: AxiosRequestConfig,
    params2?: AxiosRequestConfig,
  ): AxiosRequestConfig {
    const method = params1.method || (params2 && params2.method);

    return {
      ...this.instance.defaults,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...((method &&
          this.instance.defaults.headers[
            method.toLowerCase() as keyof HeadersDefaults
          ]) ||
          {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected stringifyFormItem(formItem: unknown) {
    if (typeof formItem === "object" && formItem !== null) {
      return JSON.stringify(formItem);
    } else {
      return `${formItem}`;
    }
  }

  protected createFormData(input: Record<string, unknown>): FormData {
    if (input instanceof FormData) {
      return input;
    }
    return Object.keys(input || {}).reduce((formData, key) => {
      const property = input[key];
      const propertyContent: any[] =
        property instanceof Array ? property : [property];

      for (const formItem of propertyContent) {
        const isFileType = formItem instanceof Blob || formItem instanceof File;
        formData.append(
          key,
          isFileType ? formItem : this.stringifyFormItem(formItem),
        );
      }

      return formData;
    }, new FormData());
  }

  public request = async <T = any, _E = any>({
    secure,
    path,
    type,
    query,
    format,
    body,
    ...params
  }: FullRequestParams): Promise<AxiosResponse<T>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const responseFormat = format || this.format || undefined;

    if (
      type === ContentType.FormData &&
      body &&
      body !== null &&
      typeof body === "object"
    ) {
      body = this.createFormData(body as Record<string, unknown>);
    }

    if (
      type === ContentType.Text &&
      body &&
      body !== null &&
      typeof body !== "string"
    ) {
      body = JSON.stringify(body);
    }

    return this.instance.request({
      ...requestParams,
      headers: {
        ...(requestParams.headers || {}),
        ...(type ? { "Content-Type": type } : {}),
      },
      params: query,
      responseType: responseFormat,
      data: body,
      url: path,
    });
  };
}

/**
 * @title NestJS Core Rest
 * @version 1.0
 * @contact
 *
 * Production-grade NestJS REST API boilerplate
 */
export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  auth = {
    /**
     * No description
     *
     * @tags Auth
     * @name LogIn
     * @summary Login user
     * @request POST:/auth/logIn
     */
    logIn: (data: LoginInput, params: RequestParams = {}) =>
      this.request<LoginOutput, AppExceptionResponseDto>({
        path: `/auth/logIn`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Public self-registration. Always creates a Member and returns tokens (auto-login).
     *
     * @tags Auth
     * @name Register
     * @summary Register a new member account
     * @request POST:/auth/register
     */
    register: (data: RegisterInput, params: RequestParams = {}) =>
      this.request<LoginOutput, AppExceptionResponseDto>({
        path: `/auth/register`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name Logout
     * @summary Revoke the current user's refresh session
     * @request POST:/auth/logout
     * @secure
     */
    logout: (params: RequestParams = {}) =>
      this.request<SuccessOutput, AppExceptionResponseDto>({
        path: `/auth/logout`,
        method: "POST",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name ChangePassword
     * @summary Update user password
     * @request PATCH:/auth/changePassword
     * @secure
     */
    changePassword: (data: ChangePasswordInput, params: RequestParams = {}) =>
      this.request<SuccessOutput, AppExceptionResponseDto>({
        path: `/auth/changePassword`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Self-service password change. Requires the current password before applying the new one.
     *
     * @tags Auth
     * @name ChangeMyPassword
     * @summary Change the current user's password
     * @request PATCH:/auth/changeMyPassword
     * @secure
     */
    changeMyPassword: (
      data: ChangeMyPasswordInput,
      params: RequestParams = {},
    ) =>
      this.request<SuccessOutput, AppExceptionResponseDto>({
        path: `/auth/changeMyPassword`,
        method: "PATCH",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description One request can consume a refresh token. Store the returned pair for the next exchange.
     *
     * @tags Auth
     * @name RefreshToken
     * @summary Rotate a refresh token
     * @request POST:/auth/refreshToken
     */
    refreshToken: (data: RefreshTokenInput, params: RequestParams = {}) =>
      this.request<RefreshTokenOutput, AppExceptionResponseDto>({
        path: `/auth/refreshToken`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),
  };
  user = {
    /**
     * No description
     *
     * @tags User
     * @name Me
     * @summary Get the authenticated user's profile
     * @request GET:/user/me
     * @secure
     */
    me: (params: RequestParams = {}) =>
      this.request<UserModel, AppExceptionResponseDto>({
        path: `/user/me`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description Lets an active user update their own name and username.
     *
     * @tags User
     * @name UpdateMe
     * @summary Update my own profile
     * @request POST:/user/updateMe
     * @secure
     */
    updateMe: (data: UpdateMeInput, params: RequestParams = {}) =>
      this.request<UserModel, AppExceptionResponseDto>({
        path: `/user/updateMe`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description An active administrator can create a member or another administrator.
     *
     * @tags User
     * @name CreateUser
     * @summary Create a user
     * @request POST:/user/createUser
     * @secure
     */
    createUser: (data: CreateUserInput, params: RequestParams = {}) =>
      this.request<UserModel, AppExceptionResponseDto>({
        path: `/user/createUser`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Returns the matching count and page from one database snapshot, with stable sorting by ID for ties.
     *
     * @tags User
     * @name ReadUsers
     * @summary List users
     * @request GET:/user
     * @secure
     */
    readUsers: (
      query?: {
        /**
         * @format uuid
         * @pattern ^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$
         */
        id?: string;
        username?: string;
        name?: string;
        role?: "Admin" | "Member";
        active?: boolean;
        /**
         * @min 0
         * @max 200
         * @default 10
         */
        take?: number;
        /**
         * @min 0
         * @max 9007199254740991
         * @default 0
         */
        skip?: number;
        sortField?: string;
        /** @default true */
        sortDescending?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<ReadUserOutput, AppExceptionResponseDto>({
        path: `/user`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * @description An administrator can update a user's profile, role, or active status.
     *
     * @tags User
     * @name UpdateUser
     * @summary Update a user
     * @request POST:/user/updateUser
     * @secure
     */
    updateUser: (data: UpdateUserInput, params: RequestParams = {}) =>
      this.request<UserModel, AppExceptionResponseDto>({
        path: `/user/updateUser`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Deactivates the user and revokes their stored refresh session.
     *
     * @tags User
     * @name DeleteUser
     * @summary Delete user
     * @request DELETE:/user/{id}
     * @secure
     */
    deleteUser: (id: string, params: RequestParams = {}) =>
      this.request<SuccessOutput, AppExceptionResponseDto>({
        path: `/user/${id}`,
        method: "DELETE",
        secure: true,
        format: "json",
        ...params,
      }),
  };
  health = {
    /**
     * No description
     *
     * @tags Health
     * @name Liveness
     * @summary Process liveness check
     * @request GET:/health/live
     */
    liveness: (params: RequestParams = {}) =>
      this.request<LivenessOutput, any>({
        path: `/health/live`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Health
     * @name Health
     * @summary Database readiness check
     * @request GET:/health
     */
    health: (params: RequestParams = {}) =>
      this.request<HealthOutput, AppExceptionResponseDto>({
        path: `/health`,
        method: "GET",
        format: "json",
        ...params,
      }),
  };
}
