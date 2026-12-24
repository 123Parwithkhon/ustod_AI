/** Ошибка с тем же кодом, который вернул бы настоящий сервер. */
export class TrialError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}
