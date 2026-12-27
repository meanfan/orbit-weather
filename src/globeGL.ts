import type { Body } from './planets'
import type { View } from './projection'
import { cameraBasis, material, type Lighting, type Texture } from './renderer'
import fragment from './globe.frag?raw'

const vertex = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`

// Only interactive globes allocate a context. The static canvas must keep
// displaying its last frame between gestures, including after a page scroll.
export function createGlobeGL(canvas: HTMLCanvasElement, map: Texture, body: Body) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
    failIfMajorPerformanceCaveat: true,
  })
  if (!gl) return null
  const dispose = () => {
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  // Some browsers still allow a software WebGL driver with the caveat
  // flag set. The bounded Canvas renderer is faster on those devices.
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  if (
    info &&
    /SwiftShader|llvmpipe|softpipe|Software Rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  ) {
    dispose()
    return null
  }
  try {
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
    gl.useProgram(program)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const upload = (name: string, layer: ImageData, unit: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.uniform1i(uniform(name), unit)
    }
    upload('surface', map, 0)
    if (map.clouds) upload('clouds', map.clouds, 1)
    if (map.night) upload('night', map.night, 2)
    const { bare, relief } = material(body)
    gl.uniform1f(uniform('relief'), relief)
    gl.uniform1i(uniform('bare'), Number(bare))
    for (const name of ['earth', 'mars', 'saturn']) gl.uniform1i(uniform(name), Number(body === name))

    const size = uniform('size'),
      camera = uniform('camera'),
      longitude = uniform('longitude')
    const light = uniform('sun'),
      phase = uniform('phase')
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Could not initialize globe textures')
    return {
      dispose,
      draw(dim: number, view: View, sun: Lighting) {
        if (canvas.width !== dim || canvas.height !== dim) {
          canvas.width = canvas.height = dim
          gl.viewport(0, 0, dim, dim)
          gl.uniform1f(size, dim)
        }
        const { ct, st, cp, sp } = cameraBasis(view)
        gl.uniformMatrix3fv(camera, false, [ct, -st * cp, st * sp, st, ct * cp, -ct * sp, 0, sp, cp])
        gl.uniform1f(longitude, view.lon / 360 + 0.5)
        gl.uniform3f(light, sun.x, sun.y, sun.z)
        gl.uniform1f(phase, sun.cloudPhase)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
    }
  } catch (error) {
    console.warn('Falling back to Canvas 2D for globe rendering', error)
    dispose()
    return null
  }
}
