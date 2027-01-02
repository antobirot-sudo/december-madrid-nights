package expo.modules.liquid

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Verre liquide : `GlassTarget` garde ce qui est derrière dans un calque, `GlassView` le réfracte en direct sur le GPU. */
class LiquidModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NivalLiquid")

    View(GlassTarget::class) {
      Name("GlassTarget")
      Prop("name") { view: GlassTarget, name: String -> view.name = name }
    }

    View(GlassView::class) {
      Name("GlassView")
      Prop("target") { view: GlassView, target: String -> view.targetName = target }
      Prop("radius") { view: GlassView, radius: Float -> view.radius = radius }
      Prop("blur") { view: GlassView, blur: Float -> view.blur = blur }
      Prop("bend") { view: GlassView, bend: Float -> view.bend = bend }
      Prop("zoom") { view: GlassView, zoom: Float -> view.zoom = zoom }
      Prop("shine") { view: GlassView, shine: Float -> view.shine = shine }
      Prop("tint") { view: GlassView, tint: FloatArray -> view.tint = tint }
      Prop("glow") { view: GlassView, glow: FloatArray -> view.glow = glow }
      Prop("touch") { view: GlassView, touch: FloatArray -> if (touch.size >= 3) view.touch = touch }
      Prop("shapes") { view: GlassView, shapes: FloatArray -> view.shapes = shapes }
      OnViewDidUpdateProps { view: GlassView -> view.refresh() }
    }
  }
}
