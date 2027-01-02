package expo.modules.liquid

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.os.Build
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference

/** Cibles présentes à l’écran, par nom. Utilisé uniquement sur le fil principal. */
internal object Targets {
  private val all = HashMap<String, WeakReference<GlassTarget>>()
  fun put(name: String, view: GlassTarget) { if (name.isNotEmpty()) all[name] = WeakReference(view) }
  fun remove(name: String, view: GlassTarget) { if (all[name]?.get() === view) all.remove(name) }
  fun find(name: String): GlassTarget? = all[name]?.get()
}

/** Dessine ses enfants à travers un calque que le verre peut relire : jamais de capture d’écran, rien ne quitte le GPU. */
@SuppressLint("ViewConstructor")
class GlassTarget(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  internal val layer: RenderNode? = if (Build.VERSION.SDK_INT >= 31) RenderNode("nival-target") else null

  var name: String = ""
    set(value) {
      if (field == value) return
      Targets.remove(field, this)
      field = value
      if (isAttachedToWindow) Targets.put(value, this)
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    Targets.put(name, this)
  }

  override fun onDetachedFromWindow() {
    Targets.remove(name, this)
    super.onDetachedFromWindow()
  }

  // React Native place lui-même les enfants : la mise en page Android ne doit pas y toucher.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = Unit

  override fun dispatchDraw(canvas: Canvas) {
    val node = layer
    if (node == null || !canvas.isHardwareAccelerated || width <= 0 || height <= 0) {
      super.dispatchDraw(canvas)
      return
    }
    node.setPosition(0, 0, width, height)
    val into = node.beginRecording(width, height)
    try {
      super.dispatchDraw(into)
    } finally {
      node.endRecording()
    }
    canvas.drawRenderNode(node)
  }
}
