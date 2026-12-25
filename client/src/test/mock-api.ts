import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { http } from '../lib/api';

export interface Reply {
  status?: number;
  data: unknown;
}

/** Answers axios requests without a server. */
export function mockApi(reply: (request: InternalAxiosRequestConfig) => Reply | Promise<Reply>) {
  http.defaults.adapter = async (config) => {
    const { status = 200, data } = await reply(config);
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('Request failed', undefined, config, null, response);
    return response;
  };
}
