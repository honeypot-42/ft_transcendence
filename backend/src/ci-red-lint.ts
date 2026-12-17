// CI red test: a floating promise is a lint warning, and the CI allows
// zero warnings, so Backend > Lint must fail. Do not merge.
export function ciRedLint(): void {
  Promise.resolve();
}
