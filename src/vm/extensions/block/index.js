import {FilesetResolver, FaceLandmarker} from '@mediapipe/tasks-vision';
import BlockType from '../../extension-support/block-type';
import ArgumentType from '../../extension-support/argument-type';
import Cast from '../../util/cast';
import {STAGE_WIDTH, STAGE_HEIGHT, toStageX, toStageY} from './stage-coordinates';
import translations from './translations.json';
import blockIcon from './block-icon.svg';
import menuIcon from './menu-icon.svg';

/**
 * Formatter which is used for translation.
 * This will be replaced which is used in the runtime.
 * @param {object} messageData - format-message object
 * @returns {string} - message for the locale
 */
let formatMessage = messageData => messageData.default;

/**
 * Setup format-message for this extension.
 */
const setupTranslations = () => {
    if (typeof formatMessage.setup !== 'function') return;
    const localeSetup = formatMessage.setup();
    if (localeSetup && localeSetup.translations[localeSetup.locale]) {
        Object.assign(
            localeSetup.translations[localeSetup.locale],
            translations[localeSetup.locale]
        );
    }
};

const EXTENSION_ID = 'aiFace';

/**
 * URL to get this extension as a module.
 * When it was loaded as a module, 'extensionURL' will be replaced a URL which is retrieved from.
 * @type {string}
 */
let extensionURL = 'https://asondemita.github.io/xcx-ai-face/dist/aiFace.mjs';

/**
 * The `dist/` folder this extension is published in. The WASM runtime and
 * the models are read from it when the module was loaded from somewhere
 * that has no `dist/` folder (a local file, for example).
 * @type {string}
 */
const DEFAULT_ASSET_BASE_URL = 'https://asondemita.github.io/xcx-ai-face/dist/';

/**
 * Version of @mediapipe/tasks-vision whose WASM runtime is fetched. It must
 * be the version bundled into this module (see package.json); a unit test
 * checks that the two agree.
 * @type {string}
 */
const TASKS_VISION_VERSION = '1.3.0';

/**
 * The folder holding the WASM runtime and the models: the `dist/` folder the
 * module was loaded from, so that no other host is needed (school filters
 * often block CDNs). It is the same for `dist/aiFace.mjs` and for a
 * versioned `dist/1.2.3/aiFace.mjs`.
 * @param {string} moduleURL - URL the extension module was loaded from.
 * @returns {string} - URL of the `dist/` folder, ending with a slash.
 */
const assetBaseURL = moduleURL => {
    const url = String(moduleURL || '');
    const at = url.lastIndexOf('/dist/');
    if (!/^https?:\/\//.test(url) || at < 0) return DEFAULT_ASSET_BASE_URL;
    return url.slice(0, at + '/dist/'.length);
};

/**
 * @param {string} moduleURL - URL the extension module was loaded from.
 * @returns {string} - folder of the WASM runtime (too large to bundle into
 *   the module). The folder name carries the version, so modules of older
 *   versions keep finding the runtime they were built for.
 */
const wasmBaseURL = moduleURL =>
    `${assetBaseURL(moduleURL)}tasks-vision-${TASKS_VISION_VERSION}/wasm`;

/**
 * @param {string} moduleURL - URL the extension module was loaded from.
 * @param {string} file - file name of a model.
 * @returns {string} - URL of the model.
 */
const modelURL = (moduleURL, file) => `${assetBaseURL(moduleURL)}models/${file}`;

/**
 * Maximum number of faces detected at once. The blocks always report the
 * first one (the leftmost on the stage).
 * @type {number}
 */
const MAX_FACES = 2;

/**
 * File name of the face model in the `models/` folder.
 * @type {string}
 */
const MODEL_FILE = 'face_landmarker.task';

/**
 * Create the MediaPipe face landmarker.
 * @param {object} fileset - the WASM fileset.
 * @param {string} delegate - 'GPU' or 'CPU'.
 * @param {string} modelAssetPath - URL of the model.
 * @returns {Promise} - resolves to the task.
 */
const createTask = (fileset, delegate, modelAssetPath) => FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
        modelAssetPath,
        delegate
    },
    runningMode: 'VIDEO',
    numFaces: MAX_FACES,
    outputFaceBlendshapes: true
});

/**
 * Video states, the same values as the video sensing extension.
 */
const VideoState = {
    OFF: 'off',
    ON: 'on',
    ON_FLIPPED: 'on-flipped'
};

/**
 * Menu items for landmark indices. "Left" / "right" are always the person's
 * own left / right, as in MediaPipe.
 */
const FACE_PARTS = [
    {value: 1, id: 'aiFace.facePart.nose', default: '鼻'},
    {value: 468, id: 'aiFace.facePart.rightEye', default: '右目'},
    {value: 473, id: 'aiFace.facePart.leftEye', default: '左目'},
    {value: 13, id: 'aiFace.facePart.upperLip', default: '上くちびる'},
    {value: 14, id: 'aiFace.facePart.lowerLip', default: '下くちびる'},
    {value: 61, id: 'aiFace.facePart.mouthRight', default: '口の右はし'},
    {value: 291, id: 'aiFace.facePart.mouthLeft', default: '口の左はし'},
    {value: 10, id: 'aiFace.facePart.forehead', default: 'おでこ'},
    {value: 152, id: 'aiFace.facePart.chin', default: 'あご'}
];

/**
 * Face expressions. Each is the average of the listed MediaPipe blendshapes.
 * @type {Array}
 */
const EXPRESSIONS = [
    {value: 'smile',
        id: 'aiFace.expression.smile',
        default: '笑顔',
        shapes: ['mouthSmileLeft', 'mouthSmileRight']},
    {value: 'jawOpen',
        id: 'aiFace.expression.jawOpen',
        default: '口を開ける',
        shapes: ['jawOpen']},
    {value: 'mouthPucker',
        id: 'aiFace.expression.mouthPucker',
        default: '口をすぼめる',
        shapes: ['mouthPucker']},
    {value: 'eyeBlinkRight',
        id: 'aiFace.expression.eyeBlinkRight',
        default: '右目を閉じる',
        shapes: ['eyeBlinkRight']},
    {value: 'eyeBlinkLeft',
        id: 'aiFace.expression.eyeBlinkLeft',
        default: '左目を閉じる',
        shapes: ['eyeBlinkLeft']},
    {value: 'browUp',
        id: 'aiFace.expression.browUp',
        default: 'まゆを上げる',
        shapes: ['browInnerUp']}
];

/**
 * Landmark (the nose) used to order faces from the left of the stage to the
 * right, so that the first one does not change when MediaPipe reorders its
 * output.
 * @type {number}
 */
const ORDER_LANDMARK = 1;

/**
 * Color of the landmark overlay.
 * @type {string}
 */
const OVERLAY_COLOR = '#00b0ff';

/**
 * The overlay canvas is drawn at twice the stage size to stay sharp.
 * @type {number}
 */
const OVERLAY_SCALE = 2;

const round1 = value => Math.round(value * 10) / 10;

/**
 * Scratch 3.0 blocks which detect faces in the camera video with MediaPipe.
 */
class ExtensionBlocks {
    /**
     * A translation object which is used in this class.
     * @param {FormatObject} formatter - translation object
     */
    static set formatMessage (formatter) {
        formatMessage = formatter;
        if (formatMessage) setupTranslations();
    }

    /**
     * @return {string} - the name of this extension.
     */
    static get EXTENSION_NAME () {
        return formatMessage({
            id: 'aiFace.name',
            default: 'AIカメラ（顔）',
            description: 'name of the extension'
        });
    }

    /**
     * @return {string} - the ID of this extension.
     */
    static get EXTENSION_ID () {
        return EXTENSION_ID;
    }

    /**
     * @return {string} - version of the MediaPipe WASM runtime this extension loads.
     */
    static get TASKS_VISION_VERSION () {
        return TASKS_VISION_VERSION;
    }

    /**
     * @return {string} - folder the WASM runtime is read from.
     */
    static get wasmBaseURL () {
        return wasmBaseURL(extensionURL);
    }

    /**
     * @return {string} - URL the face model is read from.
     */
    static get modelURL () {
        return modelURL(extensionURL, MODEL_FILE);
    }

    /**
     * URL to get this extension.
     * @type {string}
     */
    static get extensionURL () {
        return extensionURL;
    }

    /**
     * Set URL to get this extension.
     * The extensionURL will be changed to the URL of the loading server.
     * @param {string} url - URL
     */
    static set extensionURL (url) {
        extensionURL = url;
    }

    /**
     * Construct a set of blocks for the AI Camera Face extension.
     * @param {Runtime} runtime - the Scratch 3.0 runtime.
     */
    constructor (runtime) {
        /**
         * The Scratch 3.0 runtime.
         * @type {Runtime}
         */
        this.runtime = runtime;

        if (runtime.formatMessage) {
            // Replace 'formatMessage' to a formatter which is used in the runtime.
            formatMessage = runtime.formatMessage;
        }

        // Whether the detector is running.
        this._enabled = false;

        // Latest detected faces, ordered left to right on the stage.
        // Each item: {landmarks: [{x, y}] (normalized), blendshapes: {name: score}}.
        this._detections = [];

        // Loaded MediaPipe task and its in-flight load promise.
        this._task = null;
        this._taskPromise = null;
        this._filesetPromise = null;

        // Detection loop state.
        this._loopScheduled = false;
        this._lastVideoTime = -1;
        this._lastTimestamp = 0;

        // Landmark overlay (created lazily on first use). The detected
        // points are shown from the start; a block hides them.
        this._landmarksVisible = true;
        this._overlayCanvas = null;
        this._overlayCtx = null;
        this._overlaySkinId = null;
        this._overlayDrawableId = null;

        // The red stop button stops detecting, as the stop block does. The
        // video stays as it is and the loaded model is kept. (The green flag
        // stops everything first too; the start block then starts again.)
        if (typeof runtime.on === 'function') {
            runtime.on('PROJECT_STOP_ALL', () => this.stopDetection());
        }
    }

    /**
     * @returns {object} metadata for this extension and its blocks.
     */
    getInfo () {
        setupTranslations();
        return {
            id: ExtensionBlocks.EXTENSION_ID,
            name: ExtensionBlocks.EXTENSION_NAME,
            extensionURL: ExtensionBlocks.extensionURL,
            blockIconURI: blockIcon,
            menuIconURI: menuIcon,
            showStatusButton: false,
            blocks: [
                {
                    opcode: 'videoToggle',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'aiFace.videoToggle',
                        default: 'ビデオを [VIDEO_STATE] にする',
                        description: 'turn the camera video on or off'
                    }),
                    arguments: {
                        VIDEO_STATE: {
                            type: ArgumentType.STRING,
                            menu: 'videoStateMenu',
                            defaultValue: VideoState.ON
                        }
                    }
                },
                {
                    opcode: 'setVideoTransparency',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'aiFace.setVideoTransparency',
                        default: 'ビデオの透明度を [TRANSPARENCY] にする',
                        description: 'set the transparency of the video preview'
                    }),
                    arguments: {
                        TRANSPARENCY: {type: ArgumentType.NUMBER, defaultValue: 50}
                    }
                },
                '---',
                {
                    opcode: 'startDetection',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'aiFace.startDetection',
                        default: '顔をみつけはじめる',
                        description: 'start detecting faces'
                    })
                },
                {
                    opcode: 'stopDetection',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'aiFace.stopDetection',
                        default: '顔をみつけるのをやめる',
                        description: 'stop detecting faces'
                    })
                },
                {
                    opcode: 'setLandmarksVisible',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'aiFace.setLandmarksVisible',
                        default: 'みつけた点を [MODE]',
                        description: 'show or hide the detected landmarks on the stage'
                    }),
                    arguments: {
                        // The points are shown from the start, so the block offers to hide them.
                        MODE: {type: ArgumentType.STRING, menu: 'showHideMenu', defaultValue: 'hide'}
                    }
                },
                {
                    opcode: 'isFound',
                    blockType: BlockType.BOOLEAN,
                    text: formatMessage({
                        id: 'aiFace.isFound',
                        default: '顔がみつかった',
                        description: 'whether a face is in view'
                    })
                },
                '---',
                {
                    opcode: 'facePosition',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'aiFace.facePosition',
                        default: '顔の [PART] の [AXIS]',
                        description: 'stage position of a face landmark'
                    }),
                    arguments: {
                        PART: {type: ArgumentType.STRING, menu: 'facePartMenu', defaultValue: '1'},
                        AXIS: {type: ArgumentType.STRING, menu: 'axisMenu', defaultValue: 'x'}
                    }
                },
                {
                    opcode: 'faceExpression',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'aiFace.faceExpression',
                        default: '顔の [EXPRESSION] の強さ',
                        description: 'strength (0-100) of a face expression'
                    }),
                    arguments: {
                        EXPRESSION: {
                            type: ArgumentType.STRING,
                            menu: 'expressionMenu',
                            defaultValue: 'smile'
                        }
                    }
                }
            ],
            menus: {
                videoStateMenu: {acceptReporters: false, items: 'getVideoStateMenu'},
                showHideMenu: {acceptReporters: false, items: 'getShowHideMenu'},
                axisMenu: {acceptReporters: false, items: 'getAxisMenu'},
                // The part menu accepts reporters so any landmark number can be used.
                facePartMenu: {acceptReporters: true, items: 'getFacePartMenu'},
                expressionMenu: {acceptReporters: false, items: 'getExpressionMenu'}
            }
        };
    }

    // ---- Menus ----

    /**
     * Build menu items from a list of {value, id, default}.
     * @param {Array} list - menu definitions.
     * @returns {Array} - items for a block menu.
     */
    _menuItems (list) {
        return list.map(item => ({
            text: formatMessage({id: item.id, default: item.default, description: 'menu item'}),
            value: String(item.value)
        }));
    }

    getVideoStateMenu () {
        return this._menuItems([
            {value: VideoState.ON, id: 'aiFace.videoState.on', default: '入'},
            {value: VideoState.OFF, id: 'aiFace.videoState.off', default: '切'},
            {value: VideoState.ON_FLIPPED, id: 'aiFace.videoState.onFlipped', default: '左右反転'}
        ]);
    }

    getShowHideMenu () {
        return this._menuItems([
            {value: 'hide', id: 'aiFace.landmarks.hide', default: '隠す'},
            {value: 'show', id: 'aiFace.landmarks.show', default: '表示する'}
        ]);
    }

    getAxisMenu () {
        return this._menuItems([
            {value: 'x', id: 'aiFace.axis.x', default: 'x座標'},
            {value: 'y', id: 'aiFace.axis.y', default: 'y座標'}
        ]);
    }

    getFacePartMenu () {
        return this._menuItems(FACE_PARTS);
    }

    getExpressionMenu () {
        return this._menuItems(EXPRESSIONS);
    }

    // ---- Video ----

    /**
     * @returns {?object} - the runtime's video IO device.
     */
    _videoDevice () {
        const devices = this.runtime && this.runtime.ioDevices;
        return (devices && devices.video) || null;
    }

    /**
     * @returns {?HTMLVideoElement} - the camera video element, when it is on.
     */
    _videoElement () {
        const device = this._videoDevice();
        return (device && device.provider && device.provider.video) || null;
    }

    /**
     * @returns {boolean} - whether the stage shows the video mirrored.
     */
    _isMirrored () {
        const device = this._videoDevice();
        return !device || device.mirror !== false;
    }

    /**
     * Turn the camera on (mirrored unless `flipped`).
     * @param {boolean} [flipped] - show the image as the camera sees it.
     * @returns {Promise} - resolves when the video is ready or was refused.
     */
    _enableVideo (flipped = false) {
        const device = this._videoDevice();
        if (!device) return Promise.resolve();
        device.mirror = !flipped;
        const request = device.enableVideo();
        if (!request || typeof request.then !== 'function') return Promise.resolve();
        // A refused camera permission must not break the script.
        return request.catch(() => {});
    }

    videoToggle (args) {
        const state = Cast.toString(args.VIDEO_STATE);
        const device = this._videoDevice();
        if (!device) return;
        if (state === VideoState.OFF) {
            device.disableVideo();
            this._clearDetections();
            return;
        }
        return this._enableVideo(state === VideoState.ON_FLIPPED);
    }

    setVideoTransparency (args) {
        const device = this._videoDevice();
        if (!device) return;
        const transparency = Math.max(0, Math.min(100, Cast.toNumber(args.TRANSPARENCY)));
        device.setPreviewGhost(transparency);
    }

    // ---- Detection ----

    /**
     * @returns {Promise} - resolves to the WASM fileset.
     */
    _loadFileset () {
        if (!this._filesetPromise) {
            this._filesetPromise = FilesetResolver.forVisionTasks(wasmBaseURL(extensionURL))
                .catch(error => {
                    this._filesetPromise = null;
                    throw error;
                });
        }
        return this._filesetPromise;
    }

    /**
     * Create the MediaPipe task, on the GPU when possible.
     * @returns {Promise} - resolves to the task, or null when loading failed.
     */
    _loadTask () {
        if (this._task) return Promise.resolve(this._task);
        if (!this._taskPromise) {
            this._taskPromise = this._loadFileset()
                .then(fileset => {
                    const model = modelURL(extensionURL, MODEL_FILE);
                    return createTask(fileset, 'GPU', model)
                        .catch(() => createTask(fileset, 'CPU', model));
                })
                .then(task => {
                    this._task = task;
                    return task;
                })
                .catch(error => {
                    // Forget the failure so the block can be tried again.
                    this._taskPromise = null;
                    // eslint-disable-next-line no-console
                    console.error('AI Camera Face: failed to load the face detector', error);
                    return null;
                });
        }
        return this._taskPromise;
    }

    /**
     * Start detecting. The block waits until the model is loaded, so the
     * blocks after it can use the results right away.
     * @returns {Promise} - resolves when the detector is ready.
     */
    startDetection () {
        this._enabled = true;
        // Detection needs the camera, so turn it on when it is off.
        const video = this._videoElement() ? Promise.resolve() : this._enableVideo(!this._isMirrored());
        return Promise.all([video, this._loadTask()]).then(() => {
            this._scheduleLoop();
        });
    }

    stopDetection () {
        this._enabled = false;
        this._clearDetections();
    }

    _clearDetections () {
        this._detections = [];
        this._drawOverlay();
    }

    /**
     * Run the detection loop on the next animation frame while the detector
     * is enabled.
     */
    _scheduleLoop () {
        if (this._loopScheduled) return;
        if (!this._enabled) return;
        if (typeof requestAnimationFrame !== 'function') return;
        this._loopScheduled = true;
        requestAnimationFrame(() => {
            this._loopScheduled = false;
            this._detectFrame();
            this._scheduleLoop();
        });
    }

    /**
     * Run the detector on the current video frame.
     */
    _detectFrame () {
        const video = this._videoElement();
        if (!video || video.readyState < 2 || !video.videoWidth) {
            // The camera was turned off: do not keep reporting stale results.
            if (!video && this._detections.length > 0) this._clearDetections();
            return;
        }
        // Skip when the camera has not produced a new frame yet.
        if (video.currentTime === this._lastVideoTime) return;
        this._lastVideoTime = video.currentTime;
        if (!this._enabled || !this._task) return;
        // MediaPipe requires strictly increasing timestamps.
        const timestamp = Math.max(performance.now(), this._lastTimestamp + 1);
        this._lastTimestamp = timestamp;
        try {
            this._setResult(this._task.detectForVideo(video, timestamp));
        } catch (error) {
            // eslint-disable-next-line no-console
            console.warn('AI Camera Face: detection failed', error);
        }
        this._drawOverlay();
    }

    /**
     * Store a MediaPipe result as a list of faces ordered from the left of
     * the stage to the right.
     * @param {object} result - result object of the face landmarker.
     */
    _setResult (result) {
        const lists = (result && result.faceLandmarks) || [];
        const detections = lists.map((landmarks, i) => {
            const shapes = result.faceBlendshapes && result.faceBlendshapes[i];
            const blendshapes = {};
            ((shapes && shapes.categories) || []).forEach(category => {
                blendshapes[category.categoryName] = category.score;
            });
            return {landmarks, blendshapes};
        });
        const mirror = this._isMirrored();
        const orderX = detection => {
            const landmark = detection.landmarks[ORDER_LANDMARK];
            return landmark ? toStageX(landmark.x, mirror) : 0;
        };
        detections.sort((a, b) => orderX(a) - orderX(b));
        this._detections = detections;
    }

    /**
     * @returns {?object} - the first (leftmost on the stage) detected face,
     *   or null when there is none.
     */
    _detection () {
        return this._detections[0] || null;
    }

    /**
     * @returns {boolean} - whether a face is detected now.
     */
    isFound () {
        return this._detections.length > 0;
    }

    /**
     * Stage coordinate of a landmark.
     * @param {?object} detection - a detection or null.
     * @param {*} part - landmark index from a block argument.
     * @param {*} axis - 'x' or 'y'.
     * @returns {number|string} - the coordinate, or '' when it is not detected.
     */
    _coordinate (detection, part, axis) {
        if (!detection) return '';
        const landmark = detection.landmarks[Math.floor(Cast.toNumber(part))];
        if (!landmark) return '';
        if (Cast.toString(axis) === 'y') return round1(toStageY(landmark.y));
        return round1(toStageX(landmark.x, this._isMirrored()));
    }

    // ---- Blocks: faces ----

    facePosition (args) {
        return this._coordinate(this._detection(), args.PART, args.AXIS);
    }

    faceExpression (args) {
        const face = this._detection();
        if (!face) return '';
        const expression = EXPRESSIONS.find(item => item.value === Cast.toString(args.EXPRESSION));
        if (!expression) return '';
        const total = expression.shapes.reduce(
            (sum, shape) => sum + (face.blendshapes[shape] || 0), 0);
        return Math.round((total / expression.shapes.length) * 100);
    }

    // ---- Landmark overlay ----

    setLandmarksVisible (args) {
        this._landmarksVisible = Cast.toString(args.MODE) !== 'hide';
        this._drawOverlay();
    }

    /**
     * Create the renderer skin and drawable for the overlay if needed.
     * @returns {boolean} - whether the overlay is available.
     */
    _ensureOverlay () {
        if (this._overlaySkinId !== null) return true;
        const renderer = this.runtime && this.runtime.renderer;
        if (!renderer || typeof document === 'undefined') return false;
        const canvas = document.createElement('canvas');
        canvas.width = STAGE_WIDTH * OVERLAY_SCALE;
        canvas.height = STAGE_HEIGHT * OVERLAY_SCALE;
        this._overlayCanvas = canvas;
        this._overlayCtx = canvas.getContext('2d');
        this._overlaySkinId = renderer.createBitmapSkin(canvas, OVERLAY_SCALE);
        // The 'pen' layer group is above the video and behind every sprite.
        this._overlayDrawableId = renderer.createDrawable('pen');
        renderer.updateDrawableSkinId(this._overlayDrawableId, this._overlaySkinId);
        return true;
    }

    /**
     * Redraw the overlay from the latest detections (or clear it when hidden).
     */
    _drawOverlay () {
        // Nothing to clear when the overlay was never shown.
        if (!this._landmarksVisible && this._overlaySkinId === null) return;
        if (!this._ensureOverlay()) return;
        const ctx = this._overlayCtx;
        const mirror = this._isMirrored();
        ctx.clearRect(0, 0, this._overlayCanvas.width, this._overlayCanvas.height);
        if (this._landmarksVisible) {
            const point = landmark => ({
                x: (toStageX(landmark.x, mirror) + (STAGE_WIDTH / 2)) * OVERLAY_SCALE,
                y: ((STAGE_HEIGHT / 2) - toStageY(landmark.y)) * OVERLAY_SCALE
            });
            this._detections.forEach(face => {
                this._drawLines(ctx, face.landmarks, FaceLandmarker.FACE_LANDMARKS_CONTOURS,
                    OVERLAY_COLOR, 1.5, point);
                // The points the part menu offers (nose, eyes, lips, ...).
                this._drawDots(ctx, FACE_PARTS.map(part => face.landmarks[part.value]),
                    OVERLAY_COLOR, 3, point);
            });
        }
        this.runtime.renderer.updateBitmapSkin(this._overlaySkinId, this._overlayCanvas, OVERLAY_SCALE);
        this.runtime.requestRedraw();
    }

    _drawLines (ctx, landmarks, connections, color, width, point) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        (connections || []).forEach(connection => {
            const start = landmarks[connection.start];
            const end = landmarks[connection.end];
            if (!start || !end) return;
            const from = point(start);
            const to = point(end);
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
        });
        ctx.stroke();
    }

    _drawDots (ctx, landmarks, color, radius, point) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        landmarks.forEach(landmark => {
            if (!landmark) return;
            const p = point(landmark);
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    }
}

export {ExtensionBlocks as default, ExtensionBlocks as blockClass};
