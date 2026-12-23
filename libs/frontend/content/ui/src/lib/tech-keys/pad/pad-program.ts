/**
 * Class PadProgram
 * @class PadProgram
 *
 * @description
 * A program of the graphics card. It is compiled in the background: nothing asks for its result before
 * `compiled` says it is there, or the page would wait for it.
 */
export class PadProgram {
  // #region Properties
  private readonly program: WebGLProgram;

  private readonly uniforms: Map<string, WebGLUniformLocation> = new Map<
    string,
    WebGLUniformLocation
  >();
  // #endregion

  // #region Constructor
  public constructor(
    private readonly gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    this.program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader: WebGLShader | null = gl.createShader(kind);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
      // It lives as long as the program that holds it.
      gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);
  }
  // #endregion

  // #region Methods
  /**
   * Method compiled
   *
   * @description
   * Whether the result can be read without a wait.
   *
   * @param {KHR_parallel_shader_compile | null} parallel - Null where the browser cannot tell.
   *
   * @returns {boolean} True where the browser cannot tell.
   */
  public compiled(parallel: KHR_parallel_shader_compile | null): boolean {
    return (
      !parallel ||
      this.gl.getProgramParameter(this.program, parallel.COMPLETION_STATUS_KHR) === true
    );
  }

  /**
   * Method open
   *
   * @description
   * Reads the result, and the place of its parameters.
   *
   * @returns {boolean} Whether the program works.
   */
  public open(): boolean {
    const { gl, program }: this = this;
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) return false;
    const count: number = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS));
    for (let index: number = 0; index < count; index++) {
      const name: string = gl.getActiveUniform(program, index)?.name.replace('[0]', '') ?? '';
      const place: WebGLUniformLocation | null = gl.getUniformLocation(program, name);
      if (place) this.uniforms.set(name, place);
    }
    return true;
  }

  public use(): void {
    this.gl.useProgram(this.program);
  }

  /** Place of a parameter; null for one the compiler removed, which WebGL then ignores. */
  public at(name: string): WebGLUniformLocation | null {
    return this.uniforms.get(name) ?? null;
  }
  // #endregion
}
