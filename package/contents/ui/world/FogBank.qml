import QtQuick
import QtQuick.Shapes

// A bank of fog standing on the sea at one side of the screen (`side` -1 left, 1 right): one
// shape with a billowing top, thick at the edge and thinning towards the middle, its bumps
// drifting slowly. Fills the item; `time` drifts it.
Shape {
    id: bank

    property int side: 1
    property color fog: "white"
    property real time: 0

    preferredRendererType: Shape.CurveRenderer

    ShapePath {
        strokeColor: "transparent"
        fillGradient: LinearGradient {
            x1: bank.side < 0 ? 0 : bank.width
            x2: bank.side < 0 ? bank.width : 0
            y1: 0
            y2: 0
            GradientStop { position: 0; color: Qt.alpha(bank.fog, 0.95) }
            GradientStop { position: 0.45; color: Qt.alpha(bank.fog, 0.7) }
            GradientStop { position: 1; color: Qt.alpha(bank.fog, 0) }
        }
        PathSvg {
            path: {
                const w = bank.width, h = bank.height, n = 7, s = v => v.toFixed(1)
                // The top: high at the edge, lower towards the middle, in rounded billows.
                const crest = f => h * (0.04 + 0.22 * f) + h * 0.02 * Math.sin(bank.time * 0.08 + f * 9)
                const at = i => bank.side < 0 ? i / n : 1 - i / n
                let d = `M ${s(bank.side < 0 ? 0 : w)} ${s(h)} L ${s(bank.side < 0 ? 0 : w)} ${s(crest(0))}`
                for (let i = 1; i <= n; i++) {
                    const x0 = at(i - 1) * w, x1 = at(i) * w
                    const f = i / n, y = crest(f)
                    d += ` Q ${s((x0 + x1) / 2)} ${s(y - h * 0.09 * (1 - f * 0.6))} ${s(x1)} ${s(y)}`
                }
                return d + ` L ${s(bank.side < 0 ? w : 0)} ${s(h)} Z`
            }
        }
    }
}
