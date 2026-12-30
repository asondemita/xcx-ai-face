import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { blockClass } from "../../src/vm/extensions/block/index.js";
import { toStageX, toStageY } from "../../src/vm/extensions/block/stage-coordinates.js";
import translations from "../../src/vm/extensions/block/translations.json";
import entryTranslations from "../../src/gui/lib/libraries/extensions/entry/translations.json";

describe("blockClass", () => {
    const makeRuntime = (mirror = true) => ({
        formatMessage: function (msg) {
            return msg.default;
        },
        ioDevices: { video: { mirror } }
    });

    // A landmark list where every landmark sits at the given normalized position.
    const landmarks = (count, x, y) =>
        Array.from({ length: count }, () => ({ x, y, z: 0 }));

    const faceResult = faces => ({
        faceLandmarks: faces.map(f => landmarks(478, f.x, f.y)),
        faceBlendshapes: faces.map(f => ({
            categories: Object.keys(f.shapes || {}).map(name => ({
                categoryName: name,
                score: f.shapes[name]
            }))
        }))
    });

    const blocksOf = info => info.blocks.filter(item => typeof item === "object");

    test("should create an instance of blockClass", () => {
        const block = new blockClass(makeRuntime());
        expect(block).toBeInstanceOf(blockClass);
    });

    test("getInfo returns the extension id and the face blocks in order", () => {
        const block = new blockClass(makeRuntime());
        const info = block.getInfo();
        expect(info.id).toBe("aiFace");
        expect(blockClass.EXTENSION_ID).toBe("aiFace");
        expect(info.blocks.map(item => (typeof item === "object" ? item.opcode : item))).toEqual([
            "videoToggle",
            "setVideoTransparency",
            "---",
            "startDetection",
            "stopDetection",
            "setLandmarksVisible",
            "isFound",
            "---",
            "facePosition",
            "faceExpression"
        ]);
        expect(Object.keys(info.menus).sort()).toEqual([
            "axisMenu", "expressionMenu", "facePartMenu", "showHideMenu", "videoStateMenu"
        ]);
    });

    test("every block has a method and every menu has an items method", () => {
        const block = new blockClass(makeRuntime());
        const info = block.getInfo();
        blocksOf(info).forEach(b => {
            expect(typeof block[b.opcode]).toBe("function");
            Object.values(b.arguments || {}).forEach(arg => {
                if (arg.menu) expect(info.menus[arg.menu]).toBeDefined();
            });
        });
        Object.values(info.menus).forEach(menu => {
            const items = block[menu.items]();
            expect(items.length).toBeGreaterThan(0);
            items.forEach(item => expect(typeof item.value).toBe("string"));
        });
    });

    test("every message id has en / ja / ja-Hira translations", () => {
        const ids = new Set();
        const runtime = makeRuntime();
        runtime.formatMessage = msg => {
            ids.add(msg.id);
            return msg.default;
        };
        // formatMessage in the module is replaced by the constructor.
        const collector = new blockClass(runtime);
        const info = collector.getInfo();
        Object.values(info.menus).forEach(menu => collector[menu.items]());
        expect(blockClass.EXTENSION_NAME).toBe("AIカメラ（顔）");
        expect(ids.size).toBeGreaterThan(20);
        ids.forEach(id => expect(id).toMatch(/^aiFace\./));
        ["en", "ja", "ja-Hira"].forEach(locale => {
            ids.forEach(id => {
                expect(translations[locale]).toHaveProperty([id]);
            });
            // nothing is left over from the hand / body / thing blocks
            Object.keys(translations[locale]).forEach(id => {
                expect(ids).toContain(id);
            });
        });
        // restore the plain formatter for the tests that follow
        new blockClass(makeRuntime());
    });

    test("the extension is named in every language", () => {
        expect(blockClass.EXTENSION_NAME).toBe("AIカメラ（顔）");
        expect(translations.ja["aiFace.name"]).toBe("AIカメラ（顔）");
        expect(translations["ja-Hira"]["aiFace.name"]).toBe("AIカメラ（かお）");
        expect(translations.en["aiFace.name"]).toBe("AI Camera Face");
        expect(entryTranslations.ja["aiFace.entry.name"]).toBe("AIカメラ（顔）");
        expect(entryTranslations["ja-Hira"]["aiFace.entry.name"]).toBe("AIカメラ（かお）");
        expect(entryTranslations.en["aiFace.entry.name"]).toBe("AI Camera Face");
        ["en", "ja", "ja-Hira"].forEach(locale => {
            expect(entryTranslations[locale]["aiFace.entry.description"]).toMatch(/MediaPipe/);
        });
    });

    test("WASM version matches the bundled @mediapipe/tasks-vision", () => {
        const pkg = JSON.parse(fs.readFileSync(
            path.resolve(__dirname, "../../node_modules/@mediapipe/tasks-vision/package.json"),
            "utf-8"
        ));
        expect(blockClass.TASKS_VISION_VERSION).toBe(pkg.version);
    });

    test("normalized coordinates convert to stage coordinates", () => {
        // not mirrored: image left edge is stage left edge
        expect(toStageX(0, false)).toBe(-240);
        expect(toStageX(1, false)).toBe(240);
        // mirrored: image left edge is stage right edge
        expect(toStageX(0, true)).toBe(240);
        expect(toStageX(1, true)).toBe(-240);
        expect(toStageX(0.5, true)).toBeCloseTo(0);
        // image top is stage top
        expect(toStageY(0)).toBe(180);
        expect(toStageY(1)).toBe(-180);
    });

    test("reporters are empty and no face is found before anything is detected", () => {
        const block = new blockClass(makeRuntime());
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBe("");
        expect(block.facePosition({ PART: "1", AXIS: "y" })).toBe("");
        expect(block.faceExpression({ EXPRESSION: "smile" })).toBe("");
        expect(block.isFound({})).toBe(false);
    });

    test("a face is found while it is detected", () => {
        const block = new blockClass(makeRuntime());
        expect(block.isFound({})).toBe(false);
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        expect(block.isFound({})).toBe(true);
        // a KIND left in a project made for the all-in-one extension is ignored
        expect(block.isFound({ KIND: "hand" })).toBe(true);
        block._setResult({ faceLandmarks: [], faceBlendshapes: [] });
        expect(block.isFound({})).toBe(false);
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBe("");
        expect(block.faceExpression({ EXPRESSION: "smile" })).toBe("");
    });

    test("the detection blocks take no argument, and there is no count or number", () => {
        const info = new blockClass(makeRuntime()).getInfo();
        const blocks = blocksOf(info);
        ["startDetection", "stopDetection", "isFound"].forEach(opcode => {
            const definition = blocks.find(item => item.opcode === opcode);
            expect(Object.keys(definition.arguments || {})).toEqual([]);
            expect(definition.text).not.toMatch(/\[/);
            Object.keys(translations).forEach(locale => {
                expect(translations[locale][`aiFace.${opcode}`]).not.toMatch(/\[/);
            });
        });
        expect(blocks.map(item => item.opcode)).not.toContain("faceCount");
        blocks.forEach(item => {
            ["KIND", "FACE", "NUMBER"].forEach(name => {
                expect(Object.keys(item.arguments || {})).not.toContain(name);
            });
        });
        expect(info.menus.kindMenu).toBeUndefined();
    });

    test("the detected points are shown from the start", () => {
        const block = new blockClass(makeRuntime());
        expect(block._landmarksVisible).toBe(true);
        // the block offers to hide them
        const info = block.getInfo();
        const definition = info.blocks.find(item => item.opcode === "setLandmarksVisible");
        expect(definition.arguments.MODE.defaultValue).toBe("hide");
        expect(block.getShowHideMenu().map(item => item.value)).toEqual(["hide", "show"]);
        block.setLandmarksVisible({ MODE: "hide" });
        expect(block._landmarksVisible).toBe(false);
        block.setLandmarksVisible({ MODE: "show" });
        expect(block._landmarksVisible).toBe(true);
    });

    test("the points are drawn without a show block, and cleared by hide", () => {
        const calls = [];
        const ctx = new Proxy({}, {
            get: (target, name) => (name in target ? target[name] : (...args) => {
                calls.push([name, args]);
            }),
            set: (target, name, value) => {
                target[name] = value;
                return true;
            }
        });
        const originalDocument = global.document;
        global.document = { createElement: () => ({ getContext: () => ctx }) };
        try {
            const runtime = makeRuntime();
            runtime.renderer = {
                createBitmapSkin: jest.fn(() => 7),
                createDrawable: jest.fn(() => 8),
                updateDrawableSkinId: jest.fn(),
                updateBitmapSkin: jest.fn()
            };
            runtime.requestRedraw = jest.fn();
            const block = new blockClass(runtime);
            block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
            block._drawOverlay();
            expect(runtime.renderer.createDrawable).toHaveBeenCalledWith("pen");
            expect(calls.filter(call => call[0] === "lineTo").length).toBeGreaterThan(50);
            // one dot for each place of the part menu
            expect(calls.filter(call => call[0] === "arc").length).toBe(block.getFacePartMenu().length);
            expect(runtime.requestRedraw).toHaveBeenCalled();

            calls.length = 0;
            block.setLandmarksVisible({ MODE: "hide" });
            expect(calls.map(call => call[0])).toEqual(["clearRect"]);
        } finally {
            global.document = originalDocument;
        }
    });

    test("the WASM runtime and the model are read from the dist folder of the module", () => {
        const original = blockClass.extensionURL;
        try {
            expect(original).toBe("https://asondemita.github.io/xcx-ai-face/dist/aiFace.mjs");
            expect(blockClass.wasmBaseURL)
                .toBe("https://asondemita.github.io/xcx-ai-face/dist/tasks-vision-1.3.0/wasm");
            expect(blockClass.modelURL)
                .toBe("https://asondemita.github.io/xcx-ai-face/dist/models/face_landmarker.task");
            // a versioned module uses the same folder
            blockClass.extensionURL = "https://example.org/x/dist/0.1.0/aiFace.mjs";
            expect(blockClass.wasmBaseURL).toBe("https://example.org/x/dist/tasks-vision-1.3.0/wasm");
            expect(blockClass.modelURL).toBe("https://example.org/x/dist/models/face_landmarker.task");
            blockClass.extensionURL = "http://localhost:8811/dist/aiFace.mjs";
            expect(blockClass.wasmBaseURL).toBe("http://localhost:8811/dist/tasks-vision-1.3.0/wasm");
            expect(blockClass.modelURL).toBe("http://localhost:8811/dist/models/face_landmarker.task");
            // no dist folder to read from: the published one
            ["blob:https://example.org/1234", "https://example.org/aiFace.mjs", ""].forEach(url => {
                blockClass.extensionURL = url;
                expect(blockClass.modelURL)
                    .toBe("https://asondemita.github.io/xcx-ai-face/dist/models/face_landmarker.task");
                expect(blockClass.wasmBaseURL)
                    .toBe("https://asondemita.github.io/xcx-ai-face/dist/tasks-vision-1.3.0/wasm");
            });
        } finally {
            blockClass.extensionURL = original;
        }
    });

    test("the WASM runtime and the model are in dist, and no other host is used", () => {
        const root = path.resolve(__dirname, "../..");
        const dist = path.join(root, "dist");
        const wasm = path.join(dist, `tasks-vision-${blockClass.TASKS_VISION_VERSION}`, "wasm");
        const source = path.join(root, "node_modules/@mediapipe/tasks-vision/wasm");
        const files = fs.readdirSync(source);
        expect(files.length).toBe(4);
        files.forEach(file => {
            expect(fs.statSync(path.join(wasm, file)).size).toBe(fs.statSync(path.join(source, file)).size);
        });
        // only the face model is bundled
        expect(fs.readdirSync(path.join(dist, "models"))).toEqual(["face_landmarker.task"]);
        const model = path.join(dist, "models", blockClass.modelURL.split("/").pop());
        expect(fs.statSync(model).size).toBeGreaterThan(1000000);
        [
            "src/vm/extensions/block/index.js",
            "src/vm/extensions/block/stage-coordinates.js",
            "src/gui/lib/libraries/extensions/entry/index.jsx"
        ].forEach(file => {
            const code = fs.readFileSync(path.join(root, file), "utf-8");
            expect(code).not.toMatch(/jsdelivr|googleapis|unpkg|gstatic/);
            // the only host named in the source is the one it is published on
            (code.match(/https?:\/\/[^/'"`\s]+/g) || []).forEach(host => {
                expect(host).toBe("https://asondemita.github.io");
            });
        });
    });

    test("the built module names no other host, and the library's usage logging is off", () => {
        const root = path.resolve(__dirname, "../..");
        const built = fs.readFileSync(path.join(root, "dist/aiFace.mjs"), "utf-8");
        // Code only: a comment copied from scratch-vm links to a web page.
        const code = built.split("\n").filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line)).join("\n");
        const hosts = new Set(code.match(/https?:\/\/[^/'"`\s\\]+/g) || []);
        expect([...hosts]).toEqual(["https://asondemita.github.io"]);
        expect(code).not.toMatch(/jsdelivr|unpkg|gstatic/);
        // @mediapipe/tasks-vision would post usage statistics to this host
        expect(code).not.toMatch(/odml\.pa\.googleapis\.com/);
        expect(code).not.toMatch(/setInterval\(\(\)=>\{this\.flush\(\)\}/);
        expect(code).toMatch(/usage logging is off/);
        // the library as installed is the one the build patches
        const library = fs.readFileSync(
            path.join(root, "node_modules/@mediapipe/tasks-vision/vision_bundle.mjs"), "utf-8");
        expect(library.split("odml.pa.googleapis.com").length).toBe(2);
    });

    test("the source has no hand, body or thing detector left", () => {
        const code = fs.readFileSync(
            path.resolve(__dirname, "../../src/vm/extensions/block/index.js"), "utf-8");
        expect(code).not.toMatch(/GestureRecognizer|PoseLandmarker|ObjectDetector|object-labels/);
        const block = new blockClass(makeRuntime());
        ["handPosition", "handGesture", "posePosition", "objectValue", "getKindMenu"].forEach(name => {
            expect(block[name]).toBeUndefined();
        });
    });

    test("the face blocks use the first face from the left of the mirrored stage", () => {
        const block = new blockClass(makeRuntime(true));
        // Image x 0.25 is stage x +120 when mirrored, image x 0.75 is -120.
        block._setResult(faceResult([
            { x: 0.25, y: 0.5, shapes: { jawOpen: 0.9 } },
            { x: 0.75, y: 0.25, shapes: { jawOpen: 0.1 } }
        ]));
        expect(block._detections).toHaveLength(2);
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBe(-120);
        expect(block.facePosition({ PART: "1", AXIS: "y" })).toBe(90);
        // the expression is the one of the same (left) face
        expect(block.faceExpression({ EXPRESSION: "jawOpen" })).toBe(10);
    });

    test("the first face is the left one without mirroring too", () => {
        const block = new blockClass(makeRuntime(false));
        block._setResult(faceResult([
            { x: 0.75, y: 0.5, shapes: { jawOpen: 0.9 } },
            { x: 0.25, y: 0.25, shapes: { jawOpen: 0.1 } }
        ]));
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBe(-120);
        expect(block.facePosition({ PART: "1", AXIS: "y" })).toBe(90);
        expect(block.faceExpression({ EXPRESSION: "jawOpen" })).toBe(10);
    });

    test("face positions and expressions", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult(faceResult([{
            x: 0.25,
            y: 0.75,
            shapes: { mouthSmileLeft: 0.8, mouthSmileRight: 0.6, jawOpen: 0.255 }
        }]));
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBe(120);
        expect(block.facePosition({ PART: "473", AXIS: "y" })).toBe(-90);
        // smile is the average of the left and right mouth corners
        expect(block.faceExpression({ EXPRESSION: "smile" })).toBe(70);
        expect(block.faceExpression({ EXPRESSION: "jawOpen" })).toBe(26);
        // a blendshape missing from the result counts as 0
        expect(block.faceExpression({ EXPRESSION: "browUp" })).toBe(0);
        expect(block.faceExpression({ EXPRESSION: "bogus" })).toBe("");
    });

    test("every expression of the menu reports a strength", () => {
        const block = new blockClass(makeRuntime());
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        const values = block.getExpressionMenu().map(item => item.value);
        expect(values).toEqual(["smile", "jawOpen", "mouthPucker", "eyeBlinkRight", "eyeBlinkLeft", "browUp"]);
        values.forEach(value => {
            expect(block.faceExpression({ EXPRESSION: value })).toBe(0);
        });
    });

    test("faces without blendshapes still report positions", () => {
        const block = new blockClass(makeRuntime());
        block._setResult({ faceLandmarks: [landmarks(478, 0.5, 0.5)] });
        expect(block.facePosition({ PART: "1", AXIS: "x" })).toBeCloseTo(0);
        expect(block.faceExpression({ EXPRESSION: "smile" })).toBe(0);
    });

    test("a landmark number outside the model reports empty", () => {
        const block = new blockClass(makeRuntime());
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        expect(block.facePosition({ PART: "477", AXIS: "x" })).toBeCloseTo(0);
        expect(block.facePosition({ PART: "478", AXIS: "x" })).toBe("");
        expect(block.facePosition({ PART: "-1", AXIS: "y" })).toBe("");
    });

    test("the part menu lists the nose first, and its values are landmarks of the model", () => {
        const block = new blockClass(makeRuntime());
        const items = block.getFacePartMenu();
        expect(items[0]).toEqual({ text: "鼻", value: "1" });
        expect(items).toHaveLength(9);
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        items.forEach(item => {
            expect(block.facePosition({ PART: item.value, AXIS: "x" })).toBeCloseTo(0);
        });
    });

    test("the sample project uses only blocks and menu values that exist", () => {
        const file = path.resolve(__dirname, "../../projects/face-tracking.sb3");
        const project = JSON.parse(execFileSync("unzip", ["-p", file, "project.json"]).toString());
        expect(project.extensions).toEqual(["aiFace"]);
        expect(project.extensionURLs).toEqual([["aiFace", blockClass.extensionURL]]);
        const block = new blockClass(makeRuntime());
        const info = block.getInfo();
        const all = Object.values(project.targets[1].blocks);
        // every block is a standard one or one of this extension
        all.forEach(item => {
            expect(item.opcode).toMatch(/^(event|control|looks|motion|aiFace)_/);
        });
        const used = all.filter(item => item.opcode.startsWith("aiFace_"));
        expect(used.map(item => item.opcode)).toEqual(expect.arrayContaining([
            "aiFace_startDetection", "aiFace_isFound", "aiFace_facePosition"
        ]));
        // the points are shown from the start, so the sample does not turn them on
        expect(used.map(item => item.opcode)).not.toContain("aiFace_setLandmarksVisible");
        used.forEach(item => {
            const opcode = item.opcode.replace("aiFace_", "");
            if (opcode.startsWith("menu_")) {
                const menu = opcode.replace("menu_", "");
                const values = block[info.menus[menu].items]().map(entry => entry.value);
                expect(values).toContain(item.fields[menu][0]);
                return;
            }
            const definition = info.blocks.find(entry => entry.opcode === opcode);
            expect(definition).toBeDefined();
            const args = definition.arguments || {};
            Object.keys(item.fields).forEach(name => {
                expect(args[name]).toBeDefined();
                const menu = info.menus[args[name].menu];
                expect(menu.acceptReporters).toBe(false);
                expect(block[menu.items]().map(entry => entry.value)).toContain(item.fields[name][0]);
            });
            Object.keys(item.inputs).forEach(name => {
                expect(args[name]).toBeDefined();
            });
        });
    });

    test("stopping the detector clears its results", () => {
        const block = new blockClass(makeRuntime());
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        block._enabled = true;
        block.stopDetection({});
        expect(block._enabled).toBe(false);
        expect(block._detections).toHaveLength(0);
        expect(block.isFound({})).toBe(false);
    });

    test("the red stop button stops detecting and leaves the video as it is", async () => {
        const handlers = {};
        const runtime = makeRuntime();
        runtime.on = jest.fn((name, handler) => {
            handlers[name] = handler;
        });
        runtime.ioDevices.video.enableVideo = jest.fn(() => Promise.resolve());
        runtime.ioDevices.video.disableVideo = jest.fn();
        runtime.ioDevices.video.provider = { video: {} };
        const block = new blockClass(runtime);
        expect(runtime.on).toHaveBeenCalledWith("PROJECT_STOP_ALL", expect.any(Function));
        const task = {};
        block._task = task;
        block._enabled = true;
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        handlers.PROJECT_STOP_ALL();
        expect(block._enabled).toBe(false);
        expect(block.isFound({})).toBe(false);
        // the video is not turned off, its mirroring is kept, and the model stays loaded
        expect(runtime.ioDevices.video.disableVideo).not.toHaveBeenCalled();
        expect(runtime.ioDevices.video.enableVideo).not.toHaveBeenCalled();
        expect(runtime.ioDevices.video.mirror).toBe(true);
        expect(runtime.ioDevices.video.provider.video).toBeDefined();
        expect(block._task).toBe(task);

        // the green flag stops everything first; the start block then starts again
        await block.startDetection({});
        expect(block._enabled).toBe(true);
    });

    test("stopping while the model is loading does not start the loop, and starting again does", async () => {
        const handlers = {};
        const runtime = makeRuntime();
        runtime.on = (name, handler) => {
            handlers[name] = handler;
        };
        runtime.ioDevices.video.provider = { video: {} };
        const block = new blockClass(runtime);
        let loaded;
        const loading = new Promise(resolve => {
            loaded = resolve;
        });
        block._loadTask = jest.fn(() => loading);
        block._scheduleLoop = jest.fn();
        const first = block.startDetection({});
        handlers.PROJECT_STOP_ALL();
        expect(block._enabled).toBe(false);
        const second = block.startDetection({});
        loaded({});
        await Promise.all([first, second]);
        expect(block._enabled).toBe(true);
        expect(block._scheduleLoop).toHaveBeenCalled();
    });

    test("the block texts say find, not detect, in Japanese", () => {
        const info = new blockClass(makeRuntime()).getInfo();
        const text = opcode => info.blocks.find(item => item.opcode === opcode).text;
        expect(text("startDetection")).toBe("顔をみつけはじめる");
        expect(text("stopDetection")).toBe("顔をみつけるのをやめる");
        expect(text("setLandmarksVisible")).toBe("みつけた点を [MODE]");
        expect(text("isFound")).toBe("顔がみつかった");
        ["startDetection", "stopDetection", "setLandmarksVisible", "isFound"].forEach(opcode => {
            expect(translations.ja[`aiFace.${opcode}`]).toBe(text(opcode));
        });
        expect(translations["ja-Hira"]["aiFace.startDetection"]).toBe("かおを みつけはじめる");
        expect(translations["ja-Hira"]["aiFace.stopDetection"]).toBe("かおを みつけるのをやめる");
        expect(translations["ja-Hira"]["aiFace.setLandmarksVisible"]).toBe("みつけたてんを [MODE]");
        expect(translations["ja-Hira"]["aiFace.isFound"]).toBe("かおが みつかった");
        Object.values(translations.ja).concat(Object.values(translations["ja-Hira"])).forEach(message => {
            expect(message).not.toMatch(/検出|けんしゅつ/);
        });
    });

    test("the points are hidden only by hide", () => {
        const block = new blockClass(makeRuntime());
        block.setLandmarksVisible({ MODE: "hide" });
        expect(block._landmarksVisible).toBe(false);
        // anything else shows them, as in the other AI Camera extensions
        block.setLandmarksVisible({ MODE: "" });
        expect(block._landmarksVisible).toBe(true);
    });

    test("starting turns the video on when it is off, and waits for the model", async () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.enableVideo = jest.fn(() => Promise.resolve());
        const block = new blockClass(runtime);
        const task = {};
        block._loadTask = jest.fn(() => Promise.resolve(task));
        await block.startDetection({});
        expect(block._enabled).toBe(true);
        expect(runtime.ioDevices.video.enableVideo).toHaveBeenCalledTimes(1);
        expect(block._loadTask).toHaveBeenCalledTimes(1);
        // the mirroring the user chose is kept
        expect(runtime.ioDevices.video.mirror).toBe(true);

        // the video is on already: it is left as it is
        runtime.ioDevices.video.provider = { video: {} };
        await block.startDetection({});
        expect(runtime.ioDevices.video.enableVideo).toHaveBeenCalledTimes(1);
    });

    test("turning the video off clears detections", () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.disableVideo = jest.fn();
        const block = new blockClass(runtime);
        block._setResult(faceResult([{ x: 0.5, y: 0.5 }]));
        block.videoToggle({ VIDEO_STATE: "off" });
        expect(runtime.ioDevices.video.disableVideo).toHaveBeenCalled();
        expect(block._detections).toHaveLength(0);
    });

    test("video on mirrors, flipped does not, and a refused camera is not an error", async () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.enableVideo = jest.fn(() => Promise.reject(new Error("denied")));
        const block = new blockClass(runtime);
        await expect(block.videoToggle({ VIDEO_STATE: "on-flipped" })).resolves.toBeUndefined();
        expect(runtime.ioDevices.video.mirror).toBe(false);
        await block.videoToggle({ VIDEO_STATE: "on" });
        expect(runtime.ioDevices.video.mirror).toBe(true);
    });

    test("video transparency is clamped to 0..100", () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.setPreviewGhost = jest.fn();
        const block = new blockClass(runtime);
        block.setVideoTransparency({ TRANSPARENCY: 150 });
        expect(runtime.ioDevices.video.setPreviewGhost).toHaveBeenLastCalledWith(100);
        block.setVideoTransparency({ TRANSPARENCY: -5 });
        expect(runtime.ioDevices.video.setPreviewGhost).toHaveBeenLastCalledWith(0);
    });

    test("blocks do not throw without a video device", () => {
        const block = new blockClass({ formatMessage: msg => msg.default });
        expect(() => block.videoToggle({ VIDEO_STATE: "on" })).not.toThrow();
        expect(() => block.setVideoTransparency({ TRANSPARENCY: 50 })).not.toThrow();
        expect(() => block.setLandmarksVisible({ MODE: "show" })).not.toThrow();
        expect(() => block.stopDetection({})).not.toThrow();
    });
});
