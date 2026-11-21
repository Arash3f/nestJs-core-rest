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
    logIn: (
      data: {
        username: string;
        password: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format jwt */
          accessToken: string;
          /** @format jwt */
          refreshToken: string;
        },
        {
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
      >({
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
    register: (
      data: {
        name: string;
        username: string;
        /**
         * @minLength 8
         * @maxLength 128
         */
        password: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format jwt */
          accessToken: string;
          /** @format jwt */
          refreshToken: string;
        },
        {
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
      >({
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
     * @summary logout user
     * @request POST:/auth/logout
     */
    logout: (params: RequestParams = {}) =>
      this.request<
        {
          success: boolean;
        },
        any
      >({
        path: `/auth/logout`,
        method: "POST",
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
     */
    changePassword: (
      data: {
        where: {
          /**
           * @format uuid
           * @pattern ^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$
           */
          id: string;
        };
        data: {
          /**
           * @minLength 8
           * @maxLength 128
           */
          newPassword: string;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          success: boolean;
        },
        {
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
      >({
        path: `/auth/changePassword`,
        method: "PATCH",
        body: data,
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
     */
    changeMyPassword: (
      data: {
        currentPassword: string;
        /**
         * @minLength 8
         * @maxLength 128
         */
        newPassword: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          success: boolean;
        },
        {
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
      >({
        path: `/auth/changeMyPassword`,
        method: "PATCH",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name RefreshToken
     * @summary refresh token
     * @request POST:/auth/refreshToken
     */
    refreshToken: (
      data: {
        /** @format jwt */
        refreshToken: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          /** @format jwt */
          accessToken: string;
          /** @format jwt */
          refreshToken: string;
        },
        {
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
      >({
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
     * @description return the requester informations by requester Token
     *
     * @tags User
     * @name Me
     * @summary Get my information
     * @request GET:/user/me
     */
    me: (params: RequestParams = {}) =>
      this.request<
        {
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
        },
        {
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
      >({
        path: `/user/me`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * @description Lets any logged-in user update their own name/username (not role or active).
     *
     * @tags User
     * @name UpdateMe
     * @summary Update my own profile
     * @request POST:/user/updateMe
     */
    updateMe: (
      data: {
        name?: string;
        username?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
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
        },
        {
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
      >({
        path: `/user/updateMe`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Takes the user's information and after validate the information create new User
     *
     * @tags User
     * @name CreateUser
     * @summary Create new user
     * @request POST:/user/createUser
     */
    createUser: (
      data: {
        name: string;
        username: string;
        /**
         * @minLength 8
         * @maxLength 128
         */
        password: string;
        role: "Admin" | "Member";
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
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
        },
        {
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
      >({
        path: `/user/createUser`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Returns users matching the optional query filters, with pagination and sorting.
     *
     * @tags User
     * @name ReadUsers
     * @summary List users
     * @request GET:/user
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
         */
        take?: number;
        /** @min 0 */
        skip?: number;
        sortField?: string;
        sortDescending?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
          count: number;
          data: {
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
          }[];
        },
        any
      >({
        path: `/user`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * @description Takes the necessary information for update user and sends the updated use
     *
     * @tags User
     * @name UpdateUser
     * @summary Updated user
     * @request POST:/user/updateUser
     */
    updateUser: (
      data: {
        where: {
          /**
           * @format uuid
           * @pattern ^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$
           */
          id: string;
        };
        data: {
          username?: string;
          active?: boolean;
          role?: "Admin" | "Member";
          name?: string;
        };
      },
      params: RequestParams = {},
    ) =>
      this.request<
        {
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
        },
        {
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
      >({
        path: `/user/updateUser`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * @description Soft-deletes the user identified by the path id (sets active to false).
     *
     * @tags User
     * @name DeleteUser
     * @summary Delete user
     * @request DELETE:/user/{id}
     */
    deleteUser: (id: string, params: RequestParams = {}) =>
      this.request<
        {
          success: boolean;
        },
        {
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
      >({
        path: `/user/${id}`,
        method: "DELETE",
        format: "json",
        ...params,
      }),
  };
  health = {
    /**
     * No description
     *
     * @tags Health
     * @name Health
     * @summary Health check
     * @request GET:/health
     */
    health: (params: RequestParams = {}) =>
      this.request<
        {
          status: string;
          database: string;
          timestamp: string;
        },
        void
      >({
        path: `/health`,
        method: "GET",
        format: "json",
        ...params,
      }),
  };
}
