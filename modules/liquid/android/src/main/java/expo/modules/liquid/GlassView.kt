package expo.modules.liquid

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Une épaisseur de verre. Le bord se comporte comme un ménisque : plus on approche de l’arête, plus la lumière vient de loin sous le verre.
 * Android 13 et plus : réfraction réelle. En dessous : surface translucide, même forme et mêmes arêtes.
 */
@SuppressLint("ViewConstructor")
class GlassView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var targetName = ""
  var radius = 24f
  var blur = 3f
  var bend = 20f
  var zoom = 1f
  var shine = 1f
  var tint = floatArrayOf(1f, 1f, 1f, 0.3f)
  /** Lumière colorée prise dans le bas du verre. */
  var glow = floatArrayOf(0f, 0f, 0f, 0f)
  /** Doigt posé, en dp : x, y, puis gonflement du verre sous lui. */
  var touch = floatArrayOf(0f, 0f, 0f)
  /** Deux gouttes qui fusionnent, en dp : x, y, l, h, rayon de chacune, puis étendue de la soudure. Vide : le verre remplit la vue. */
  var shapes = FloatArray(0)

  private val px = resources.displayMetrics.density
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val here = IntArray(2)
  private val there = IntArray(2)
  private var dx = Int.MIN_VALUE
  private var dy = Int.MIN_VALUE
  private var seen: GlassTarget? = null
  private var observer: ViewTreeObserver? = null
  private val watch = ViewTreeObserver.OnPreDrawListener { track(); true }
  private val glass: Glass? = if (Build.VERSION.SDK_INT >= 33) Glass() else null

  init {
    setWillNotDraw(false)
  }

  fun refresh() {
    glass?.stale = true
    invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    observer = viewTreeObserver.also { it.addOnPreDrawListener(watch) }
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    glass?.stale = true
  }

  override fun onDetachedFromWindow() {
    observer?.let { if (it.isAlive) it.removeOnPreDrawListener(watch) }
    viewTreeObserver.let { if (it.isAlive) it.removeOnPreDrawListener(watch) }
    observer = null
    seen = null
    super.onDetachedFromWindow()
  }

  /** Redessine seulement si le verre a bougé par rapport à ce qu’il recouvre ; le contenu, lui, est relu en direct par le GPU. */
  private fun track() {
    if (glass == null || width == 0) return
    val target = Targets.find(targetName)
    if (target == null) {
      if (seen != null) { seen = null; invalidate() }
      return
    }
    getLocationInWindow(here)
    target.getLocationInWindow(there)
    val x = here[0] - there[0]
    val y = here[1] - there[1]
    if (x != dx || y != dy || target !== seen) {
      dx = x
      dy = y
      seen = target
      invalidate()
    }
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val g = glass
    val layer = seen?.layer
    if (g != null && Build.VERSION.SDK_INT >= 33 && layer != null && layer.hasDisplayList() && canvas.isHardwareAccelerated) g.draw(canvas, layer) else plain(canvas)
  }

  private fun plain(canvas: Canvas) {
    val one = shapes.size >= 11
    val o = if (shapes.size >= 11 && shapes[7] > 1f) 5 else 0
    val l = if (one) shapes[o] * px else 0f
    val t = if (one) shapes[o + 1] * px else 0f
    val e = if (one) l + shapes[o + 2] * px else width.toFloat()
    val b = if (one) t + shapes[o + 3] * px else height.toFloat()
    if (e - l < 2f || b - t < 2f) return
    val r = min((if (one) shapes[o + 4] else radius) * px, min(e - l, b - t) / 2f)
    paint.style = Paint.Style.FILL
    paint.color = Color.argb((min(1f, tint[3] + 0.24f) * 255).toInt(), (tint[0] * 255).toInt(), (tint[1] * 255).toInt(), (tint[2] * 255).toInt())
    canvas.drawRoundRect(l, t, e, b, r, r, paint)
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = px
    paint.color = Color.argb(217, 255, 255, 255)
    canvas.drawRoundRect(l + px / 2, t + px / 2, e - px / 2, b - px / 2, r, r, paint)
  }

  @RequiresApi(33)
  private inner class Glass {
    /** L’effet n’est reconstruit que si la forme ou un réglage a changé, jamais pendant un simple défilement. */
    var stale = true
    private val node = RenderNode("nival-glass")
    private val shader = RuntimeShader(SOURCE)

    fun draw(canvas: Canvas, behind: RenderNode) {
      val two = shapes.size >= 11
      // rectangles des deux gouttes, en pixels de la vue
      val ax = if (two) shapes[0] * px else 0f
      val ay = if (two) shapes[1] * px else 0f
      val aw = if (two) shapes[2] * px else width.toFloat()
      val ah = if (two) shapes[3] * px else height.toFloat()
      val ar = (if (two) shapes[4] else radius) * px
      val bw = if (two) shapes[7] * px else 0f
      val bh = if (two) shapes[8] * px else 0f
      val bx = if (two) shapes[5] * px else 0f
      val by = if (two) shapes[6] * px else 0f
      val hasA = aw > 1f && ah > 1f
      val hasB = bw > 1f && bh > 1f
      if (!hasA && !hasB) return
      val left = if (!hasB) ax else if (!hasA) bx else min(ax, bx)
      val top = if (!hasB) ay else if (!hasA) by else min(ay, by)
      val right = if (!hasB) ax + aw else if (!hasA) bx + bw else max(ax + aw, bx + bw)
      val bottom = if (!hasB) ay + ah else if (!hasA) by + bh else max(ay + ah, by + bh)
      val join = if (two) max(1f, shapes[10] * px) else 1f
      val pad = ceil((bend + blur * 2 + touch[2]) * px + (if (two) join * 0.3f else 0f)).toInt()
      val ox = floor(left).toInt() - pad
      val oy = floor(top).toInt() - pad
      val w = ceil(right).toInt() + pad - ox
      val h = ceil(bottom).toInt() + pad - oy
      if (w > 8192 || h > 8192) return

      if (stale) {
        shader.setFloatUniform("span", top - oy, bottom - oy)
        shader.setFloatUniform("a", ax - ox + aw / 2, ay - oy + ah / 2, if (hasA) aw / 2 else -1f, ah / 2)
        shader.setFloatUniform("b", bx - ox + bw / 2, by - oy + bh / 2, if (hasB) bw / 2 else -1f, bh / 2)
        shader.setFloatUniform("radii", min(ar, min(aw, ah) / 2), min((if (two) shapes[9] else 0f) * px, min(bw, bh) / 2))
        shader.setFloatUniform("join", join)
        shader.setFloatUniform("depth", max(4f, if (hasB) min(bw, bh) / 2 else min(aw, ah) / 2))
        shader.setFloatUniform("finger", touch[0] * px - ox, touch[1] * px - oy, touch[2] * px)
        shader.setFloatUniform("px", px)
        shader.setFloatUniform("bend", bend)
        shader.setFloatUniform("zoom", zoom)
        shader.setFloatUniform("shine", shine)
        shader.setFloatUniform("tint", tint)
        shader.setFloatUniform("glow", glow)
        val bent = RenderEffect.createRuntimeShaderEffect(shader, "content")
        node.setRenderEffect(if (blur > 0f) RenderEffect.createChainEffect(bent, RenderEffect.createBlurEffect(blur * px, blur * px, Shader.TileMode.CLAMP)) else bent)
        stale = false
      }
      node.setPosition(0, 0, w, h)
      val into = node.beginRecording(w, h)
      try {
        into.drawColor(BACK)
        into.translate((-ox - dx).toFloat(), (-oy - dy).toFloat())
        into.drawRenderNode(behind)
      } finally {
        node.endRecording()
      }
      canvas.save()
      canvas.translate(ox.toFloat(), oy.toFloat())
      canvas.drawRenderNode(node)
      canvas.restore()
    }
  }

  private companion object {
    const val BACK = 0xFFF4F8FD.toInt()
    const val SOURCE = """
      uniform shader content;
      uniform float2 span;
      uniform float4 a;
      uniform float4 b;
      uniform float2 radii;
      uniform float join;
      uniform float depth;
      uniform float3 finger;
      uniform float px;
      uniform float bend;
      uniform float zoom;
      uniform float shine;
      uniform float4 tint;
      uniform float4 glow;

      float box(float2 p, float2 h, float r) {
        float2 q = abs(p) - h + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, float2(0.0))) - r;
      }
      // Distance au bord : deux gouttes soudées, plus la bosse que le doigt soulève.
      float field(float2 p) {
        float d = a.z > 0.0 ? box(p - a.xy, a.zw, radii.x) : 100000.0;
        if (b.z > 0.0) {
          float e = box(p - b.xy, b.zw, radii.y);
          if (a.z > 0.0) {
            float h = clamp(0.5 + 0.5 * (e - d) / join, 0.0, 1.0);
            d = mix(e, d, h) - join * h * (1.0 - h);
          } else {
            d = e;
          }
        }
        float2 f = p - finger.xy;
        float s = 30.0 * px;
        return d - finger.z * exp(-dot(f, f) / (2.0 * s * s));
      }
      half4 main(float2 p) {
        float d = field(p);
        float alpha = 1.0 - smoothstep(-0.6, 0.6, d);
        if (alpha <= 0.0) return half4(0.0);

        // Direction de l’arête la plus proche.
        float2 n = float2(field(p + float2(1.0, 0.0)) - field(p - float2(1.0, 0.0)), field(p + float2(0.0, 1.0)) - field(p - float2(0.0, 1.0)));
        n /= max(length(n), 0.001);

        // Profil d’un bord arrondi : plat au centre, presque vertical à l’arête.
        float w = min((bend * 0.95 + 4.0) * px, depth);
        float t = clamp(1.0 + d / w, 0.0, 1.0);
        float s = 1.0 - sqrt(max(0.0, 1.0 - t * t));
        float2 c = b.z > 0.0 ? b.xy : a.xy;
        float2 at = c + (p - c) / zoom - n * s * bend * px;
        // Sous le doigt, le verre est plus épais : il grossit.
        float2 f = p - finger.xy;
        float near = exp(-dot(f, f) / (2.0 * 34.0 * 34.0 * px * px)) * clamp(finger.z / (9.0 * px), 0.0, 1.0);
        at -= f * near * 0.30;

        // Dispersion : le rouge et le bleu ne sont pas déviés pareil.
        float2 k = n * s * 2.0 * px;
        half3 col = half3(content.eval(at - k).r, content.eval(at).g, content.eval(at + k).b);

        // Le verre ravive un peu les couleurs, puis prend sa teinte, plus dense en haut.
        half lum = dot(col, half3(0.30, 0.59, 0.11));
        col = mix(half3(lum), col, half(1.18));
        float v = clamp((p.y - span.x) / max(span.y - span.x, 1.0), 0.0, 1.0);
        col = mix(col, half3(tint.rgb), half(clamp(tint.a * (1.10 - 0.20 * v), 0.0, 1.0)));

        // Lumière colorée qui s’accumule dans le bas.
        float pool = (0.35 * smoothstep(0.30, 1.0, v) + 0.65 * s * smoothstep(0.25, 1.0, v)) * glow.a;
        col = half3(1.0) - (half3(1.0) - clamp(col, half3(0.0), half3(1.0))) * (half3(1.0) - half3(glow.rgb) * half(pool));

        // Ombre interne, juste après le liseré : c’est elle qui donne l’épaisseur.
        float2 sunDir = float2(-0.50, -0.866);
        float face = dot(n, sunDir);
        float inner = smoothstep(0.0, 2.0 * px, -d) * exp(-max(-d - 2.0 * px, 0.0) / (5.5 * px));
        col -= half3(0.170, 0.125, 0.070) * half(inner * (0.55 + 0.75 * abs(face)));

        // Lumière venue d’en haut à gauche, renvoyée par l’arête opposée.
        float rim = smoothstep(1.7 * px, 0.25 * px, -d);
        float edge = 0.16 + 0.84 * pow(abs(face), 2.0);
        float light = rim * edge * (face > 0.0 ? 1.0 : 0.75) + s * (0.24 * max(face, 0.0) + 0.10 * max(-face, 0.0));
        // Second reflet, plus fin, à l’intérieur de l’épaisseur.
        float band = exp(-pow((-d - 5.0 * px) / (1.1 * px), 2.0));
        light += band * 0.24 * smoothstep(0.45, 1.0, abs(face));
        light += 0.05 * smoothstep(0.55, 0.0, v) + 0.16 * near;
        col = mix(clamp(col, half3(0.0), half3(1.0)), half3(1.0), half(clamp(light * shine, 0.0, 1.0)));
        return half4(col * half(alpha), half(alpha));
      }
    """
  }
}
