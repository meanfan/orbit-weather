#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D surface, clouds, night;
uniform mat3 camera;
uniform vec3 sun;
uniform float size, longitude, phase, relief;
uniform bool earth, mars, saturn, bare;
out vec4 color;

const float PI = 3.14159265359;

void main() {
  vec2 p = gl_FragCoord.xy * (2.0 / size) - 1.0;
  float z2 = 1.0 - dot(p, p);
  float z = sqrt(max(0.0, z2));
  vec3 normal = vec3(p, z);
  // The same east, north, forward basis as pick() and the software renderer.
  vec3 n = camera * normal;
  vec3 light = camera * sun;
  float angle = n.x == 0.0 && n.z == 0.0 ? 0.0 : atan(n.x, n.z);
  vec2 uv = vec2(longitude + angle / (2.0 * PI),
                 0.5 - asin(clamp(n.y, -1.0, 1.0)) / PI);
  // Derivatives must include both sides of the limb. Across atan's seam
  // take the shorter arc, or the sampler sees a whole planet in one pixel.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  if (z2 <= 0.0) {
    color = vec4(0.0);
    return;
  }

  vec3 base = textureGrad(surface, uv, dx, dy).rgb * 255.0;
  float cosine = dot(normal, sun);
  vec2 tangent = vec2(light.x * n.z - light.z * n.x, light.y - cosine * n.y);
  float day = smoothstep(0.0, 1.0, 0.5 + cosine * (bare ? 75.0 : mars ? 8.0 : 5.7));
  float incidence = cosine;
  if (relief > 0.0 && day > 0.0) {
    // Filter the height samples at the same footprint as the albedo.
    vec2 stepUV = 1.0 / vec2(textureSize(surface, 0));
    vec2 x = vec2(stepUV.x, 0.0), y = vec2(0.0, stepUV.y);
    vec2 slope = vec2(textureGrad(surface, uv + x, dx, dy).g - textureGrad(surface, uv - x, dx, dy).g,
                      textureGrad(surface, uv - y, dx, dy).g - textureGrad(surface, uv + y, dx, dy).g);
    incidence -= relief * 255.0 * dot(slope, tangent) * inversesqrt(max(0.025, 1.0 - n.y * n.y));
  }
  float direct = day * (0.28 + 0.78 * sqrt(clamp(incidence, 0.0, 1.0)));
  if (saturn && abs(light.y) > 0.002) {
    float t = -n.y / light.y;
    if (t > 0.0) {
      float radius = sqrt(max(0.0, 1.0 + 2.0 * t * cosine + t * t));
      float ring = smoothstep(0.0, 1.0, (radius - 1.23) * 13.0) * smoothstep(0.0, 1.0, (2.15 - radius) * 12.0);
      direct *= 1.0 - ring * (radius > 1.87 && radius < 1.93 ? 0.12 : 0.49);
    }
  }

  float limb = 1.0 - z, limb2 = limb * limb, haze = limb2 * limb, edge = haze * haze;
  float rim = (haze * 0.6 + edge * 0.73 + edge * edge * 0.65) * (0.05 + direct);
  float ambient = 0.11 + 0.075 * (1.0 - day);
  vec3 rgb;
  if (mars) {
    rgb = (base * vec3(1.1, 1.14, 1.12) - vec3(21, 12, 8)) * (ambient + direct)
        + rim * vec3(138, 126, 115) + (1.0 - day) * vec3(-6, 4, 18);
  } else if (earth) {
    float water = clamp((base.b - base.r - 12.0) * 0.034, 0.0, 1.0);
    float glint = clamp((cosine + z) * inversesqrt(max(0.00001, 2.0 + 2.0 * sun.z)), 0.0, 1.0);
    float spec = water * day * (0.78 * pow(glint, 104.0) + 0.26 * pow(glint, 15.0));
    vec2 cloudUV = uv - vec2(phase, 0.0);
    vec2 shadow = vec2(3.0, -3.0) * tangent / vec2(textureSize(clouds, 0));
    float alpha = textureGrad(clouds, cloudUV, dx, dy).r * (255.0 / 270.0);
    float shade = textureGrad(clouds, cloudUV + shadow, dx, dy).r * (255.0 / 760.0);
    float ground = direct * (1.0 - alpha) * (1.0 - shade) + ambient * 0.64;
    float cloud = alpha * (direct * 240.0 + 18.0);
    float lamp = textureGrad(night, uv, dx, dy).r * 255.0;
    float emission = max(0.0, lamp - 18.0) * (1.0 - day) * (1.0 - alpha * 0.7);
    rgb = (base + vec3(0, 13, 34)) * ground + spec * vec3(211, 217, 237) + cloud
        + rim * vec3(70, 150, 290) + emission * vec3(1.95, 1.32, 0.71) + vec3(0, 6, 17);
  } else {
    rgb = base * (ambient + direct) + rim * vec3(108, 123, 145) * (bare ? 0.35 : 1.0);
  }
  float fill = (1.0 - day) * (0.3 * limb2 + 0.7 * edge);
  rgb += vec3(3, 4, 9) + fill * vec3(16, 27, 46);
  float coverage = min(1.0, z2 * size * (107.5 / 255.0));
  color = vec4(clamp(rgb / 255.0, 0.0, 1.0) * coverage, coverage);
}
