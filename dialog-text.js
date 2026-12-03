/* Font-independent, local OCR for option text the bundled bitmap font cannot read.
 * Button geometry still comes from Alt1. Results are keyed to the text raster
 * so text from a previous menu can never confirm the current conversation.
 */
(function (root) {
    "use strict";
    var worker, busy = false, cache = {}, order = [];
    var state = root.QuestDialogText = { error: null, pending: false };
    function getWorker() {
        if (!worker) {
            var base = location.protocol === "file:" ? "https://mcgowanandrew1993.github.io/rs3-quest-helper-assist-fix/" : location.href;
            worker = Tesseract.createWorker("eng", 1, {
                workerPath: new URL("ocr/worker.min.js", base).href,
                corePath: new URL("ocr/core/", base).href,
                langPath: new URL("ocr/lang/", base).href,
                gzip: false, cacheMethod: "none", workerBlobURL: true
            }).then(function (w) {
                return w.setParameters({ tessedit_pageseg_mode: "7" }).then(function () { return w; });
            });
        }
        return worker;
    }
    state.read = function (img, rows, right) {
        var width = Math.floor(right - rows[0].x - 50);
        if (width < 40) return null;
        var hash = 2166136261, images = [];
        rows.forEach(function (r) {
            var data = img.toData(r.x + 25, r.y + 1, width, 17);
            // Ignore button borders, hover shading and the green overlay.
            // Keep each bright, neutral glyph pixel at its exact position;
            // even a changed letter invalidates the cached menu immediately.
            hash = Math.imul(hash ^ images.length, 16777619);
            for (var y = 3; y < 14; y++) for (var x = 0; x < data.width; x++) {
                var i = (y * data.width + x) * 4;
                var lo = Math.min(data.data[i], data.data[i + 1], data.data[i + 2]);
                var hi = Math.max(data.data[i], data.data[i + 1], data.data[i + 2]);
                if (lo >= 110 && hi - lo < 65) hash = Math.imul(hash ^ (1 + y * 768 + x), 16777619);
            }
            images.push(data);
        });
        var key = rows.length + ":" + (hash >>> 0);
        if (Object.prototype.hasOwnProperty.call(cache, key)) {
            var texts = cache[key];
            return texts && rows.map(function (r, i) {
                return { text: texts[i], x: r.x + 25, y: r.y + 7, width: width,
                    buttonx: r.x - 1, hover: r.hover, active: r.active };
            });
        }
        if (busy) return null;
        busy = state.pending = true;
        Promise.resolve().then(getWorker).then(async function (w) {
            var texts = [];
            for (var i = 0; i < images.length; i++) {
                var data = images[i];
                // Light text on dark buttons becomes black on white for OCR.
                for (var j = 0; j < data.data.length; j += 4) {
                    var v = 255 - Math.max(data.data[j], data.data[j + 1], data.data[j + 2]);
                    data.data[j] = data.data[j + 1] = data.data[j + 2] = v;
                    data.data[j + 3] = 255;
                }
                var source = document.createElement("canvas");
                source.width = data.width; source.height = data.height;
                source.getContext("2d").putImageData(data, 0, 0);
                var canvas = document.createElement("canvas");
                canvas.width = data.width * 3 + 24; canvas.height = data.height * 3 + 24;
                var ctx = canvas.getContext("2d");
                ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(source, 12, 12, data.width * 3, data.height * 3);
                var result = await w.recognize(canvas);
                var text = result.data.text.trim().replace(/\s+/g, " ");
                if (result.data.confidence < 55 || text.length < 2) { texts = null; break; }
                texts.push(text);
            }
            cache[key] = texts; order.push(key);
            while (order.length > 6) delete cache[order.shift()];
            state.error = null;
        }).catch(function (err) {
            state.error = "Dialogue text reader: " + (err.message || err);
        }).then(function () { busy = state.pending = false; });
        return null;
    };
})(window);
