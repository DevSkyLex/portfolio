import { loggableError } from '@internal/backend-http/lib/loggable-error/loggable-error';

describe('loggableError', (): void => {
  it('cuts the values of a failed query and keeps the query and the stack', (): void => {
    const error: Error = new Error(
      'Failed query: insert into messages values ($1)\nparams: camille@exemple.fr,Bonjour\n    at home,$&',
    );
    const logged: string = loggableError(error);
    expect(logged).toContain('Failed query: insert into messages values ($1)\nparams: [redacted]');
    expect(logged).toContain('loggable-error.spec.ts');
    expect(logged).not.toMatch(/camille|Bonjour|at home/);
  });

  it('still cuts them when the stack does not repeat the message', (): void => {
    const error: Error = new Error('Failed query: select\nparams: camille@exemple.fr');
    error.stack = 'at camille@exemple.fr';
    expect(loggableError(error)).toBe('Error: Failed query: select\nparams: [redacted]');
  });

  it('leaves other errors as they are', (): void => {
    const error: Error = new Error('db down');
    expect(loggableError(error)).toBe(error.stack);
    delete error.stack;
    expect(loggableError(error)).toBe('db down');
    expect(loggableError('plain text')).toBe('plain text');
  });
});
