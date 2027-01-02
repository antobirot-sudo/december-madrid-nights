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
    glass?.stale = true
  }

  override fun onDetachedFromWindow() {
    observer?.let { if (it.isAlive) it.removeOnPreDrawListener(watch) }
    viewTreeObserver.let { if (it.isAlive) it.removeOnPreDrawListener(watch) }
    observer = null
    seen = null
    super.onDetachedFromWindow()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    glass?.stale = true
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
    val r = min(radius * px, min(width, height) / 2f)
    paint.style = Paint.Style.FILL
    paint.color = Color.argb((min(1f, tint[3] + 0.24f) * 255).toInt(), (tint[0] * 255).toInt(), (tint[1] * 255).toInt(), (tint[2] * 255).toInt())
    canvas.drawRoundRect(0f, 0f, width.toFloat(), height.toFloat(), r, r, paint)
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = px
    paint.color = Color.argb(217, 255, 255, 255)
    canvas.drawRoundRect(px / 2, px / 2, width - px / 2, height - px / 2, r, r, paint)
  }

  @RequiresApi(33)
  private inner class Glass {
    var stale = true
    private val node = RenderNode("nival-glass")
    private val shader = RuntimeShader(SOURCE)

    fun draw(canvas: Canvas, behind: RenderNode) {
      val pad = ceil((bend + blur * 2) * px).toInt()
      val w = width + 2 * pad
      val h = height + 2 * pad
      if (stale) {
        shader.setFloatUniform("size", w.toFloat(), h.toFloat())
        shader.setFloatUniform("pad", pad.toFloat())
        shader.setFloatUniform("radius", radius * px)
        shader.setFloatUniform("px", px)
        shader.setFloatUniform("bend", bend)
        shader.setFloatUniform("zoom", zoom)
        shader.setFloatUniform("shine", shine)
        shader.setFloatUniform("tint", tint)
        val bent = RenderEffect.createRuntimeShaderEffect(shader, "content")
        node.setRenderEffect(if (blur > 0f) RenderEffect.createChainEffect(bent, RenderEffect.createBlurEffect(blur * px, blur * px, Shader.TileMode.CLAMP)) else bent)
        stale = false
      }
      node.setPosition(0, 0, w, h)
      val into = node.beginRecording(w, h)
      try {
        into.drawColor(BACK)
        into.translate((pad - dx).toFloat(), (pad - dy).toFloat())
        into.drawRenderNode(behind)
      } finally {
        node.endRecording()
      }
      canvas.save()
      canvas.translate(-pad.toFloat(), -pad.toFloat())
      canvas.drawRenderNode(node)
      canvas.restore()
    }
  }

  private companion object {
    const val BACK = 0xFFF4F8FD.toInt()
    const val SOURCE = """
      uniform shader content;
      uniform float2 size;
      uniform float pad;
      uniform float radius;
      uniform float px;
      uniform float bend;
      uniform float zoom;
      uniform float shine;
      uniform float4 tint;

      float box(float2 p, float2 b, float r) {
        float2 q = abs(p) - b + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, float2(0.0))) - r;
      }
      half4 main(float2 p) {
        float2 c = size * 0.5;
        float2 b = c - pad;
        float2 q = p - c;
        float r = min(radius, min(b.x, b.y));
        float d = box(q, b, r);
        float a = 1.0 - smoothstep(-0.6, 0.6, d);
        if (a <= 0.0) return half4(0.0);

        // Direction de l’arête la plus proche.
        float2 n = float2(box(q + float2(1.0, 0.0), b, r) - box(q - float2(1.0, 0.0), b, r), box(q + float2(0.0, 1.0), b, r) - box(q - float2(0.0, 1.0), b, r));
        n /= max(length(n), 0.001);

        // Profil d’un bord arrondi : plat au centre, presque vertical à l’arête.
        float w = min((bend * 0.95 + 4.0) * px, min(b.x, b.y));
        float t = clamp(1.0 + d / w, 0.0, 1.0);
        float s = 1.0 - sqrt(max(0.0, 1.0 - t * t));
        float2 at = c + q / zoom - n * s * bend * px;

        // Dispersion : le rouge et le bleu ne sont pas déviés pareil.
        float2 k = n * s * 2.0 * px;
        half3 col = half3(content.eval(at - k).r, content.eval(at).g, content.eval(at + k).b);

        // Le verre ravive un peu les couleurs, puis prend sa teinte, plus dense en haut.
        half lum = dot(col, half3(0.30, 0.59, 0.11));
        col = mix(half3(lum), col, half(1.16));
        float v = (q.y + b.y) / (2.0 * b.y);
        col = mix(col, half3(tint.rgb), half(clamp(tint.a * (1.10 - 0.20 * v), 0.0, 1.0)));

        // Lumière venue d’en haut à gauche, renvoyée par l’arête opposée.
        float2 sunDir = float2(-0.50, -0.866);
        float face = dot(n, sunDir);
        float rim = smoothstep(1.7 * px, 0.25 * px, -d);
        float edge = 0.10 + 0.90 * pow(abs(face), 2.2);
        float light = rim * edge * (face > 0.0 ? 1.0 : 0.70) + s * (0.22 * max(face, 0.0) + 0.08 * max(-face, 0.0));
        light += 0.05 * smoothstep(0.55, 0.0, v);
        // Ombre interne, juste après le liseré : c’est elle qui donne l’épaisseur.
        float inner = smoothstep(0.0, 2.0 * px, -d) * exp(-max(-d - 2.0 * px, 0.0) / (5.5 * px));
        col -= half3(0.130, 0.095, 0.050) * half(inner * (0.50 + 0.80 * max(-face, 0.0)));
        // La lumière se mélange vers le blanc : une simple addition virerait au cyan sur le ciel.
        col = mix(clamp(col, half3(0.0), half3(1.0)), half3(1.0), half(clamp(light * shine, 0.0, 1.0)));
        return half4(col * half(a), half(a));
      }
    """
  }
}
