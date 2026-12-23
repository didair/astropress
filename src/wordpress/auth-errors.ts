export class AstroPressAuthRequiredError extends Error {
  loginUrl: string;
  response: Response;

  constructor(loginUrl: string) {
    super(`Authentication required. Redirect the request to ${loginUrl}.`);
    this.name = 'AstroPressAuthRequiredError';
    this.loginUrl = loginUrl;
    this.response = Response.redirect(loginUrl, 302);
  }
}

export class AstroPressAuthActionError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AstroPressAuthActionError';
    this.status = status;
    this.code = code;
  }
}
