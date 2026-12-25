/** What a controller returns. `asyncHandler` sends it. */
export class ApiResponse {
  constructor(
    readonly status: number,
    readonly data: unknown,
  ) {}
}
