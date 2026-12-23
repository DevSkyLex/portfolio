import type { PadCamera } from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import type { PadCard } from '@internal/content-web-ui/lib/tech-keys/pad/pad-card';
import { PadEngraving } from '@internal/content-web-ui/lib/tech-keys/pad/pad-engraving';
import type { LogoCut } from '@internal/content-web-ui/lib/tech-keys/pad/pad-logo';
import {
  caseMesh,
  floorMesh,
  keyMesh,
  MESH_STRIDE,
  type PadMesh,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-mesh';
import { PadProgram } from '@internal/content-web-ui/lib/tech-keys/pad/pad-program';
import type { KeyState, PadScene } from '@internal/content-web-ui/lib/tech-keys/pad/pad-scene';
import {
  MAX_LIGHTS,
  PART,
  PRINT_FRAGMENT,
  SCENE_FRAGMENT,
  SCENE_VERTEX,
  SCREEN_VERTEX,
  SHRINK_FRAGMENT,
  SPREAD_FRAGMENT,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-shaders';
import type { PadGrid } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';
import {
  PadTargets,
  type PadPicture,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-targets';

/** Numbers of a key that never change: its place, its two colours, and its logo. */
const FIXED: number = 12;

/** Numbers of a key that change: how deep it is, and its light. */
const MOVING: number = 2;

/** Bytes of a number. */
const BYTES: number = Float32Array.BYTES_PER_ELEMENT;

/** Brightness of an unlit logo: the technologies that lead stay ahead of the others. */
const IDLE: { readonly leading: number; readonly other: number } = { leading: 1, other: 0.4 };

/** Below this a light is off. */
const DARK: number = 0.004;

/** A part of the pad on the card. */
interface Shape {
  readonly array: WebGLVertexArrayObject;
  readonly count: number;
}

/**
 * Class PadRenderer
 * @class PadRenderer
 *
 * @description
 * Everything the pad holds on the graphics card, and one picture of it: the scene, its glow, and the print on
 * the canvas. A lost context takes all of it: the owner then makes another one.
 */
export class PadRenderer {
  // #region Properties
  private readonly scene: PadProgram;

  private readonly shrink: PadProgram;

  private readonly spread: PadProgram;

  private readonly print: PadProgram;

  private readonly programs: readonly PadProgram[];

  private readonly engraving: PadEngraving;

  private readonly keys: Shape;

  private readonly case: Shape;

  private readonly floor: Shape;

  /** The passes over the whole picture read no vertex. */
  private readonly nothing: WebGLVertexArrayObject;

  private readonly movingBuffer: WebGLBuffer;

  private readonly fixedBuffer: WebGLBuffer;

  private readonly moving: Float32Array;

  private readonly fixed: Float32Array;

  private readonly lights: Float32Array = new Float32Array(MAX_LIGHTS * 4);

  private readonly lightFrom: Float32Array = new Float32Array(MAX_LIGHTS * 3);

  private readonly lightTo: Float32Array = new Float32Array(MAX_LIGHTS * 3);

  private readonly resolved: readonly number[];

  private readonly pixel: Uint8Array = new Uint8Array(4);

  private targets: PadTargets | null = null;

  /** Next key to dress, and next layer to engrave: a blank key has none. */
  private dressed: number = 0;

  private layer: number = 0;
  // #endregion

  // #region Constructor
  public constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly card: PadCard,
    pen: CanvasRenderingContext2D | null,
    private readonly states: readonly KeyState[],
    private readonly grid: PadGrid,
    private readonly logos: Readonly<Record<string, string | undefined>>,
  ) {
    this.scene = new PadProgram(gl, SCENE_VERTEX, SCENE_FRAGMENT);
    this.shrink = new PadProgram(gl, SCREEN_VERTEX, SHRINK_FRAGMENT);
    this.spread = new PadProgram(gl, SCREEN_VERTEX, SPREAD_FRAGMENT);
    this.print = new PadProgram(gl, SCREEN_VERTEX, PRINT_FRAGMENT);
    this.programs = [this.scene, this.shrink, this.spread, this.print];
    const drawn: KeyState[] = states.filter((key: KeyState): boolean => this.logoOf(key) !== '');
    this.engraving = new PadEngraving(gl, card, pen, drawn.length);

    this.moving = new Float32Array(states.length * MOVING);
    this.fixed = new Float32Array(states.length * FIXED);
    this.case = this.shape(caseMesh(grid));
    this.floor = this.shape(floorMesh(grid));
    this.keys = this.shape(keyMesh());
    this.fixedBuffer = this.instances(this.fixed.byteLength, [2, 3, 3, 4], 2);
    this.movingBuffer = this.instances(this.moving.byteLength, [MOVING], 6);
    this.nothing = gl.createVertexArray();
    this.resolved = [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT];
  }
  // #endregion

  // #region Methods
  /**
   * Method prepare
   *
   * @description
   * Engraves logos for a few milliseconds, then looks for the programs.
   *
   * @param {number} budget - Time to spend, in milliseconds.
   *
   * @returns {boolean} Whether everything is ready to be opened.
   */
  public prepare(budget: number): boolean {
    const start: number = performance.now();
    while (this.dressed < this.states.length) {
      const key: KeyState | undefined = this.states[this.dressed];
      if (key) this.dress(key, this.dressed);
      this.dressed++;
      if (performance.now() - start > budget) return false;
    }
    return this.programs.every((program: PadProgram): boolean =>
      program.compiled(this.card.parallel),
    );
  }

  /**
   * Method open
   *
   * @description
   * Ends the preparation.
   *
   * @returns {boolean} Whether the pad can be drawn.
   */
  public open(): boolean {
    const { gl }: this = this;
    if (!this.programs.every((program: PadProgram): boolean => program.open())) return false;
    this.engraving.finish();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fixedBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fixed);

    // What no picture changes.
    const { scene, print, grid }: this = this;
    scene.use();
    gl.uniform1i(scene.at('uLogos'), 0);
    gl.uniform1i(scene.at('uHalos'), 1);
    gl.uniform4f(
      scene.at('uGrid'),
      (grid.columns - 1) / 2,
      (grid.rows - 1) / 2,
      grid.columns / 2,
      grid.rows / 2,
    );
    gl.uniform1f(scene.at('uDark'), grid.dark);
    for (const program of [this.shrink, this.spread, print]) {
      program.use();
      gl.uniform1i(program.at('uPicture'), 2);
    }
    gl.uniform1i(print.at('uGlow'), 3);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE);
    return true;
  }

  /**
   * Method resize
   *
   * @description
   * Makes the pictures for a size of the canvas.
   *
   * @param {number} width - Pixels of the canvas.
   * @param {number} height - Pixels of the canvas.
   */
  public resize(width: number, height: number): void {
    if (this.targets?.width === width && this.targets.height === height) return;
    this.targets?.free();
    this.targets = new PadTargets(this.gl, this.card, width, height);
  }

  /**
   * Method draw
   *
   * @description
   * Draws a picture on the canvas.
   *
   * @param {PadScene} scene - What stands on the pad.
   * @param {PadCamera} camera - Where it is seen from.
   * @param {number} fade - Share of the width where the left border fades.
   */
  public draw(scene: PadScene, camera: PadCamera, fade: number): void {
    const { gl, targets }: this = this;
    if (!targets) return;
    this.drawScene(scene, camera, targets);

    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.nothing);
    this.shrink.use();
    let last: PadPicture = targets.flat;
    for (const picture of targets.glow) {
      this.pass(this.shrink, last, picture);
      last = picture;
    }
    this.spread.use();
    gl.enable(gl.BLEND);
    for (let index: number = targets.glow.length - 2; index >= 0; index--) {
      const picture: PadPicture | undefined = targets.glow[index];
      if (!picture) continue;
      this.pass(this.spread, last, picture);
      last = picture;
    }
    gl.disable(gl.BLEND);
    this.print.use();
    gl.uniform1f(this.print.at('uFade'), Math.max(fade, 1e-4));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, last.texture);
    this.pass(this.print, targets.flat, null);
  }

  /** Marks the end of the picture that was just ordered. */
  public mark(): WebGLSync | null {
    const { gl }: this = this;
    const mark: WebGLSync | null = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return mark;
  }

  /** Whether the card is past a mark, that is then forgotten. */
  public passed(mark: WebGLSync): boolean {
    const { gl }: this = this;
    if (gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(mark);
    return true;
  }

  /** Waits for the end of the picture that was just ordered: it holds the page. */
  public wait(): void {
    const { gl }: this = this;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
  }

  private drawScene(scene: PadScene, camera: PadCamera, targets: PadTargets): void {
    const { gl, scene: program, moving }: this = this;
    const lights: number = this.collect(scene.keys);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.movingBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, moving);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene);
    gl.viewport(0, 0, targets.width, targets.height);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.engraving.logos);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.engraving.halos);

    program.use();
    gl.uniformMatrix4fv(program.at('uCamera'), false, camera.matrix);
    gl.uniform3fv(program.at('uEye'), camera.position);
    gl.uniform3fv(program.at('uRoom'), scene.room);
    gl.uniform4fv(program.at('uRing'), scene.ring);
    gl.uniform3fv(program.at('uRingHue'), scene.ringHue);
    gl.uniform1i(program.at('uLightCount'), lights);
    gl.uniform4fv(program.at('uLights'), this.lights);
    gl.uniform3fv(program.at('uLightFrom'), this.lightFrom);
    gl.uniform3fv(program.at('uLightTo'), this.lightTo);

    // From the front to the back: what is hidden is never lit.
    gl.uniform1i(program.at('uPart'), PART.keys);
    gl.bindVertexArray(this.keys.array);
    gl.drawElementsInstanced(
      gl.TRIANGLES,
      this.keys.count,
      gl.UNSIGNED_SHORT,
      0,
      this.states.length,
    );
    gl.uniform1i(program.at('uPart'), PART.case);
    gl.bindVertexArray(this.case.array);
    gl.drawElements(gl.TRIANGLES, this.case.count, gl.UNSIGNED_SHORT, 0);
    gl.uniform1i(program.at('uPart'), PART.floor);
    gl.bindVertexArray(this.floor.array);
    gl.drawElements(gl.TRIANGLES, this.floor.count, gl.UNSIGNED_SHORT, 0);

    const { width, height }: PadTargets = targets;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.scene);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.flat.frame);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // A phone then does not write the samples back to its memory.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, this.resolved);
  }

  /** Reads one picture into another, or into the canvas. */
  private pass(program: PadProgram, from: PadPicture, to: PadPicture | null): void {
    const { gl, targets }: this = this;
    const { width, height }: { width: number; height: number } = to ?? targets ?? from;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform2f(program.at('uPixel'), 1 / from.width, 1 / from.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Copies the keys for the card, and keeps the strongest lights; returns how many there are. */
  private collect(keys: readonly KeyState[]): number {
    let count: number = 0;
    for (let index: number = 0; index < keys.length; index++) {
      const key: KeyState | undefined = keys[index];
      if (!key) continue;
      this.moving[index * MOVING] = key.depth;
      this.moving[index * MOVING + 1] = key.light;
      if (key.light < DARK) continue;
      const place: number = count < MAX_LIGHTS ? count++ : this.weakest(key.light);
      if (place < 0) continue;
      this.lights[place * 4] = key.column;
      this.lights[place * 4 + 1] = key.row;
      this.lights[place * 4 + 2] = key.depth;
      this.lights[place * 4 + 3] = key.light;
      this.lightFrom.set(key.shine.from, place * 3);
      this.lightTo.set(key.shine.to, place * 3);
    }
    return count;
  }

  /** Light to give up for a stronger one, -1 when there is none. */
  private weakest(light: number): number {
    let found: number = -1;
    let least: number = light;
    for (let place: number = 0; place < MAX_LIGHTS; place++) {
      const power: number = this.lights[place * 4 + 3] ?? 0;
      if (power >= least) continue;
      least = power;
      found = place;
    }
    return found;
  }

  /** Drawing of a key, empty for a blank one. */
  private logoOf({ tech }: KeyState): string {
    return (tech === null ? undefined : this.logos[tech]) ?? '';
  }

  /** Writes what never changes on a key, and engraves it. */
  private dress(key: KeyState, index: number): void {
    const markup: string = this.logoOf(key);
    const layer: number = markup ? this.layer++ : -1;
    const cut: LogoCut | null = markup ? this.engraving.engrave(markup, layer) : null;
    this.fixed.set(
      [
        key.column,
        key.row,
        ...key.shine.from,
        ...key.shine.to,
        cut ? layer : -1,
        key.leading ? IDLE.leading : IDLE.other,
        key.shine.glow,
        cut?.depth ?? 0,
      ],
      index * FIXED,
    );
  }

  /** Sends a mesh to the card. */
  private shape({ vertices, indices }: PadMesh): Shape {
    const { gl }: this = this;
    const array: WebGLVertexArrayObject = gl.createVertexArray();
    gl.bindVertexArray(array);
    this.buffer(gl.ARRAY_BUFFER);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (const place of [0, 1]) {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, 3, gl.FLOAT, false, MESH_STRIDE * BYTES, place * 3 * BYTES);
    }
    this.buffer(gl.ELEMENT_ARRAY_BUFFER);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return { array, count: indices.length };
  }

  /** Adds numbers of each key to the shape that is bound, in attributes of these sizes. */
  private instances(bytes: number, sizes: readonly number[], first: number): WebGLBuffer {
    const { gl }: this = this;
    const buffer: WebGLBuffer = this.buffer(gl.ARRAY_BUFFER);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW);
    const stride: number = sizes.reduce((sum: number, size: number): number => sum + size, 0);
    let start: number = 0;
    sizes.forEach((size: number, index: number): void => {
      gl.enableVertexAttribArray(first + index);
      gl.vertexAttribPointer(first + index, size, gl.FLOAT, false, stride * BYTES, start * BYTES);
      gl.vertexAttribDivisor(first + index, 1);
      start += size;
    });
    return buffer;
  }

  private buffer(kind: number): WebGLBuffer {
    const { gl }: this = this;
    const buffer: WebGLBuffer = gl.createBuffer();
    gl.bindBuffer(kind, buffer);
    return buffer;
  }
  // #endregion
}
