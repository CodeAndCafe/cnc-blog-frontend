/**
 * Non-blocking WebGL2 program linking.
 *
 * Reading COMPILE_STATUS or LINK_STATUS straight after linking stalls the main
 * thread and the GPU process until the driver has compiled the shaders, which
 * drops frames for anyone already scrolling. Start every program first and only
 * query it once the driver reports it is done.
 */
export interface PendingProgram {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  shaders: readonly [WebGLShader, WebGLShader];
}

const POLL_INTERVAL_MS = 16;
const MAX_WAIT_MS = 4000;

export function startProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): PendingProgram | null {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteProgram(program);
    return null;
  }

  gl.shaderSource(vertex, vertexSource);
  gl.compileShader(vertex);
  gl.shaderSource(fragment, fragmentSource);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return { gl, program, shaders: [vertex, fragment] };
}

export function finishProgram(pending: PendingProgram): WebGLProgram | null {
  const { gl, program, shaders } = pending;
  shaders.forEach((shader) => gl.deleteShader(shader));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function discardProgram({ gl, program, shaders }: PendingProgram): void {
  shaders.forEach((shader) => gl.deleteShader(shader));
  gl.deleteProgram(program);
}

/**
 * Run `onReady` once every program has linked in the background. Cancelling
 * before that frees the programs.
 */
export function whenProgramsReady(
  pending: readonly PendingProgram[],
  onReady: () => void,
): () => void {
  const parallel = pending[0]?.gl.getExtension('KHR_parallel_shader_compile');
  const startedAt = performance.now();
  let settled = false;

  const isLinking = () =>
    Boolean(parallel) &&
    performance.now() - startedAt < MAX_WAIT_MS &&
    pending.some(
      ({ gl, program }) =>
        !gl.getProgramParameter(program, parallel!.COMPLETION_STATUS_KHR),
    );

  const check = () => {
    if (isLinking()) {
      timerId = window.setTimeout(check, POLL_INTERVAL_MS);
      return;
    }
    settled = true;
    onReady();
  };
  let timerId = window.setTimeout(check, POLL_INTERVAL_MS);

  return () => {
    window.clearTimeout(timerId);
    if (settled) return;
    settled = true;
    pending.forEach(discardProgram);
  };
}
