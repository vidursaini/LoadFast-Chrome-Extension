var background = function() {
  "use strict";
  var _a, _b;
  function defineBackground(arg) {
    if (arg == null || typeof arg === "function") return { main: arg };
    return arg;
  }
  const browser$1 = ((_b = (_a = globalThis.browser) == null ? void 0 : _a.runtime) == null ? void 0 : _b.id) ? globalThis.browser : globalThis.chrome;
  const browser = browser$1;
  const isDebug = true;
  const config = {
    // Use localhost in development, production URL otherwise
    baseUrl: "http://localhost:3000",
    allowedOrigins: ["http://localhost:3000"],
    debug: isDebug,
    auth: {
      extensionEndpoint: "/api/auth/extension",
      refreshInterval: 30 * 60 * 1e3
      // 30 minutes in milliseconds
    }
  };
  background;
  async function verifyToken(token) {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1e3;
    let retries = 0;
    while (retries < MAX_RETRIES) {
      try {
        console.log(
          `[LoadFast] Verifying token with server... (attempt ${retries + 1}/${MAX_RETRIES})`
        );
        const response = await fetch(`${config.baseUrl}/api/token`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-api-token": token,
            // Add cache control header
            "Cache-Control": "no-cache, no-store"
          },
          // Add credentials to ensure cookies are sent
          credentials: "include",
          // Disable cache
          cache: "no-store",
          // Add mode to handle CORS
          mode: "cors"
        });
        const data = await response.json();
        console.log("[LoadFast] Token verification response:", data);
        if (!response.ok) {
          console.error("[LoadFast] Token verification failed:", data);
          return false;
        }
        const isValid = !!(data.userId && data.hasAccess);
        if (isValid) {
          console.log("[LoadFast] Token verified successfully");
          await chrome.storage.local.set({
            isAuthenticated: true,
            token,
            userEmail: data.email || "User",
            hasAccess: true
          });
          chrome.runtime.sendMessage({
            type: "UPDATE_AUTH_STATUS",
            isAuthenticated: true
          });
          return true;
        }
        console.log(
          "[LoadFast] Token invalid or user does not have access:",
          data
        );
        return false;
      } catch (error) {
        retries++;
        console.error(
          `[LoadFast] Token verification error (attempt ${retries}/${MAX_RETRIES}):`,
          error
        );
        if (error instanceof TypeError && error.message === "Failed to fetch") {
          console.log("[LoadFast] Network error - this could be due to:");
          console.log(
            "- CORS issues: The server may not allow requests from the extension"
          );
          console.log(
            "- Cloudflare blocking: Security rules may be blocking the request"
          );
          console.log(
            "- Server unreachable: The server might be down or DNS issues"
          );
        }
        if (retries >= MAX_RETRIES) {
          console.error("[LoadFast] Maximum retry attempts reached");
          return false;
        }
        await new Promise(
          (resolve) => setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
        );
      }
    }
    return false;
  }
  async function checkAuthStatus() {
    try {
      console.log("[LoadFast] Checking auth status...");
      const state = await getAuthState();
      if (!state.token) {
        console.log("[LoadFast] No auth token found");
        return false;
      }
      if (!state.isAuthenticated) {
        const isValid = await verifyToken(state.token);
        console.log("[LoadFast] Auth status:", { isValid });
        chrome.runtime.sendMessage({
          type: "UPDATE_AUTH_STATUS",
          isAuthenticated: isValid
        });
        if (!isValid) {
          await clearAuthState();
        }
        return isValid;
      }
      return true;
    } catch (error) {
      console.error("[LoadFast] Auth status check error:", error);
      await clearAuthState();
      return false;
    }
  }
  async function authenticateExtension(shouldOpenSettings = false) {
    try {
      console.log("[LoadFast] Authenticating extension...");
      const state = await getAuthState();
      if (state.token) {
        console.log("[LoadFast] Found stored token, verifying...");
        const isValid = await verifyToken(state.token);
        if (isValid) {
          return true;
        }
      }
      if (shouldOpenSettings) {
        console.log("[LoadFast] No valid token, redirecting to settings page");
        const settingsUrl = `${config.baseUrl}/settings`;
        await chrome.tabs.create({ url: settingsUrl });
      } else {
        console.log("[LoadFast] No valid token, but skipping redirect");
      }
      await clearAuthState();
      return false;
    } catch (error) {
      console.error("[LoadFast] Authentication error:", error);
      return false;
    }
  }
  async function getAuthState() {
    try {
      const state = await chrome.storage.local.get([
        "isAuthenticated",
        "token",
        "userEmail",
        "hasAccess"
      ]);
      return {
        isAuthenticated: !!state.token,
        token: state.token || null,
        userEmail: state.userEmail,
        hasAccess: !!state.hasAccess
      };
    } catch (error) {
      console.error("[LoadFast] Error getting auth state:", error);
      return {
        isAuthenticated: false,
        token: null,
        hasAccess: false
      };
    }
  }
  async function clearAuthState() {
    try {
      await chrome.storage.local.remove([
        "isAuthenticated",
        "token",
        "userEmail",
        "hasAccess"
      ]);
      chrome.runtime.sendMessage({
        type: "UPDATE_AUTH_STATUS",
        isAuthenticated: false
      });
    } catch (error) {
      console.error("[LoadFast] Error clearing auth state:", error);
    }
  }
  background;
  /*! @license DOMPurify 3.2.5 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.2.5/LICENSE */
  const {
    entries,
    setPrototypeOf,
    isFrozen,
    getPrototypeOf,
    getOwnPropertyDescriptor
  } = Object;
  let {
    freeze,
    seal,
    create
  } = Object;
  let {
    apply,
    construct
  } = typeof Reflect !== "undefined" && Reflect;
  if (!freeze) {
    freeze = function freeze2(x) {
      return x;
    };
  }
  if (!seal) {
    seal = function seal2(x) {
      return x;
    };
  }
  if (!apply) {
    apply = function apply2(fun, thisValue, args) {
      return fun.apply(thisValue, args);
    };
  }
  if (!construct) {
    construct = function construct2(Func, args) {
      return new Func(...args);
    };
  }
  const arrayForEach = unapply(Array.prototype.forEach);
  const arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
  const arrayPop = unapply(Array.prototype.pop);
  const arrayPush = unapply(Array.prototype.push);
  const arraySplice = unapply(Array.prototype.splice);
  const stringToLowerCase = unapply(String.prototype.toLowerCase);
  const stringToString = unapply(String.prototype.toString);
  const stringMatch = unapply(String.prototype.match);
  const stringReplace = unapply(String.prototype.replace);
  const stringIndexOf = unapply(String.prototype.indexOf);
  const stringTrim = unapply(String.prototype.trim);
  const objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
  const regExpTest = unapply(RegExp.prototype.test);
  const typeErrorCreate = unconstruct(TypeError);
  function unapply(func) {
    return function(thisArg) {
      if (thisArg instanceof RegExp) {
        thisArg.lastIndex = 0;
      }
      for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
        args[_key - 1] = arguments[_key];
      }
      return apply(func, thisArg, args);
    };
  }
  function unconstruct(func) {
    return function() {
      for (var _len2 = arguments.length, args = new Array(_len2), _key2 = 0; _key2 < _len2; _key2++) {
        args[_key2] = arguments[_key2];
      }
      return construct(func, args);
    };
  }
  function addToSet(set, array) {
    let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
    if (setPrototypeOf) {
      setPrototypeOf(set, null);
    }
    let l = array.length;
    while (l--) {
      let element = array[l];
      if (typeof element === "string") {
        const lcElement = transformCaseFunc(element);
        if (lcElement !== element) {
          if (!isFrozen(array)) {
            array[l] = lcElement;
          }
          element = lcElement;
        }
      }
      set[element] = true;
    }
    return set;
  }
  function cleanArray(array) {
    for (let index = 0; index < array.length; index++) {
      const isPropertyExist = objectHasOwnProperty(array, index);
      if (!isPropertyExist) {
        array[index] = null;
      }
    }
    return array;
  }
  function clone(object) {
    const newObject = create(null);
    for (const [property, value] of entries(object)) {
      const isPropertyExist = objectHasOwnProperty(object, property);
      if (isPropertyExist) {
        if (Array.isArray(value)) {
          newObject[property] = cleanArray(value);
        } else if (value && typeof value === "object" && value.constructor === Object) {
          newObject[property] = clone(value);
        } else {
          newObject[property] = value;
        }
      }
    }
    return newObject;
  }
  function lookupGetter(object, prop) {
    while (object !== null) {
      const desc = getOwnPropertyDescriptor(object, prop);
      if (desc) {
        if (desc.get) {
          return unapply(desc.get);
        }
        if (typeof desc.value === "function") {
          return unapply(desc.value);
        }
      }
      object = getPrototypeOf(object);
    }
    function fallbackValue() {
      return null;
    }
    return fallbackValue;
  }
  const html$1 = freeze(["a", "abbr", "acronym", "address", "area", "article", "aside", "audio", "b", "bdi", "bdo", "big", "blink", "blockquote", "body", "br", "button", "canvas", "caption", "center", "cite", "code", "col", "colgroup", "content", "data", "datalist", "dd", "decorator", "del", "details", "dfn", "dialog", "dir", "div", "dl", "dt", "element", "em", "fieldset", "figcaption", "figure", "font", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "head", "header", "hgroup", "hr", "html", "i", "img", "input", "ins", "kbd", "label", "legend", "li", "main", "map", "mark", "marquee", "menu", "menuitem", "meter", "nav", "nobr", "ol", "optgroup", "option", "output", "p", "picture", "pre", "progress", "q", "rp", "rt", "ruby", "s", "samp", "section", "select", "shadow", "small", "source", "spacer", "span", "strike", "strong", "style", "sub", "summary", "sup", "table", "tbody", "td", "template", "textarea", "tfoot", "th", "thead", "time", "tr", "track", "tt", "u", "ul", "var", "video", "wbr"]);
  const svg$1 = freeze(["svg", "a", "altglyph", "altglyphdef", "altglyphitem", "animatecolor", "animatemotion", "animatetransform", "circle", "clippath", "defs", "desc", "ellipse", "filter", "font", "g", "glyph", "glyphref", "hkern", "image", "line", "lineargradient", "marker", "mask", "metadata", "mpath", "path", "pattern", "polygon", "polyline", "radialgradient", "rect", "stop", "style", "switch", "symbol", "text", "textpath", "title", "tref", "tspan", "view", "vkern"]);
  const svgFilters = freeze(["feBlend", "feColorMatrix", "feComponentTransfer", "feComposite", "feConvolveMatrix", "feDiffuseLighting", "feDisplacementMap", "feDistantLight", "feDropShadow", "feFlood", "feFuncA", "feFuncB", "feFuncG", "feFuncR", "feGaussianBlur", "feImage", "feMerge", "feMergeNode", "feMorphology", "feOffset", "fePointLight", "feSpecularLighting", "feSpotLight", "feTile", "feTurbulence"]);
  const svgDisallowed = freeze(["animate", "color-profile", "cursor", "discard", "font-face", "font-face-format", "font-face-name", "font-face-src", "font-face-uri", "foreignobject", "hatch", "hatchpath", "mesh", "meshgradient", "meshpatch", "meshrow", "missing-glyph", "script", "set", "solidcolor", "unknown", "use"]);
  const mathMl$1 = freeze(["math", "menclose", "merror", "mfenced", "mfrac", "mglyph", "mi", "mlabeledtr", "mmultiscripts", "mn", "mo", "mover", "mpadded", "mphantom", "mroot", "mrow", "ms", "mspace", "msqrt", "mstyle", "msub", "msup", "msubsup", "mtable", "mtd", "mtext", "mtr", "munder", "munderover", "mprescripts"]);
  const mathMlDisallowed = freeze(["maction", "maligngroup", "malignmark", "mlongdiv", "mscarries", "mscarry", "msgroup", "mstack", "msline", "msrow", "semantics", "annotation", "annotation-xml", "mprescripts", "none"]);
  const text = freeze(["#text"]);
  const html = freeze(["accept", "action", "align", "alt", "autocapitalize", "autocomplete", "autopictureinpicture", "autoplay", "background", "bgcolor", "border", "capture", "cellpadding", "cellspacing", "checked", "cite", "class", "clear", "color", "cols", "colspan", "controls", "controlslist", "coords", "crossorigin", "datetime", "decoding", "default", "dir", "disabled", "disablepictureinpicture", "disableremoteplayback", "download", "draggable", "enctype", "enterkeyhint", "face", "for", "headers", "height", "hidden", "high", "href", "hreflang", "id", "inputmode", "integrity", "ismap", "kind", "label", "lang", "list", "loading", "loop", "low", "max", "maxlength", "media", "method", "min", "minlength", "multiple", "muted", "name", "nonce", "noshade", "novalidate", "nowrap", "open", "optimum", "pattern", "placeholder", "playsinline", "popover", "popovertarget", "popovertargetaction", "poster", "preload", "pubdate", "radiogroup", "readonly", "rel", "required", "rev", "reversed", "role", "rows", "rowspan", "spellcheck", "scope", "selected", "shape", "size", "sizes", "span", "srclang", "start", "src", "srcset", "step", "style", "summary", "tabindex", "title", "translate", "type", "usemap", "valign", "value", "width", "wrap", "xmlns", "slot"]);
  const svg = freeze(["accent-height", "accumulate", "additive", "alignment-baseline", "amplitude", "ascent", "attributename", "attributetype", "azimuth", "basefrequency", "baseline-shift", "begin", "bias", "by", "class", "clip", "clippathunits", "clip-path", "clip-rule", "color", "color-interpolation", "color-interpolation-filters", "color-profile", "color-rendering", "cx", "cy", "d", "dx", "dy", "diffuseconstant", "direction", "display", "divisor", "dur", "edgemode", "elevation", "end", "exponent", "fill", "fill-opacity", "fill-rule", "filter", "filterunits", "flood-color", "flood-opacity", "font-family", "font-size", "font-size-adjust", "font-stretch", "font-style", "font-variant", "font-weight", "fx", "fy", "g1", "g2", "glyph-name", "glyphref", "gradientunits", "gradienttransform", "height", "href", "id", "image-rendering", "in", "in2", "intercept", "k", "k1", "k2", "k3", "k4", "kerning", "keypoints", "keysplines", "keytimes", "lang", "lengthadjust", "letter-spacing", "kernelmatrix", "kernelunitlength", "lighting-color", "local", "marker-end", "marker-mid", "marker-start", "markerheight", "markerunits", "markerwidth", "maskcontentunits", "maskunits", "max", "mask", "media", "method", "mode", "min", "name", "numoctaves", "offset", "operator", "opacity", "order", "orient", "orientation", "origin", "overflow", "paint-order", "path", "pathlength", "patterncontentunits", "patterntransform", "patternunits", "points", "preservealpha", "preserveaspectratio", "primitiveunits", "r", "rx", "ry", "radius", "refx", "refy", "repeatcount", "repeatdur", "restart", "result", "rotate", "scale", "seed", "shape-rendering", "slope", "specularconstant", "specularexponent", "spreadmethod", "startoffset", "stddeviation", "stitchtiles", "stop-color", "stop-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-opacity", "stroke", "stroke-width", "style", "surfacescale", "systemlanguage", "tabindex", "tablevalues", "targetx", "targety", "transform", "transform-origin", "text-anchor", "text-decoration", "text-rendering", "textlength", "type", "u1", "u2", "unicode", "values", "viewbox", "visibility", "version", "vert-adv-y", "vert-origin-x", "vert-origin-y", "width", "word-spacing", "wrap", "writing-mode", "xchannelselector", "ychannelselector", "x", "x1", "x2", "xmlns", "y", "y1", "y2", "z", "zoomandpan"]);
  const mathMl = freeze(["accent", "accentunder", "align", "bevelled", "close", "columnsalign", "columnlines", "columnspan", "denomalign", "depth", "dir", "display", "displaystyle", "encoding", "fence", "frame", "height", "href", "id", "largeop", "length", "linethickness", "lspace", "lquote", "mathbackground", "mathcolor", "mathsize", "mathvariant", "maxsize", "minsize", "movablelimits", "notation", "numalign", "open", "rowalign", "rowlines", "rowspacing", "rowspan", "rspace", "rquote", "scriptlevel", "scriptminsize", "scriptsizemultiplier", "selection", "separator", "separators", "stretchy", "subscriptshift", "supscriptshift", "symmetric", "voffset", "width", "xmlns"]);
  const xml = freeze(["xlink:href", "xml:id", "xlink:title", "xml:space", "xmlns:xlink"]);
  const MUSTACHE_EXPR = seal(/\{\{[\w\W]*|[\w\W]*\}\}/gm);
  const ERB_EXPR = seal(/<%[\w\W]*|[\w\W]*%>/gm);
  const TMPLIT_EXPR = seal(/\$\{[\w\W]*/gm);
  const DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
  const ARIA_ATTR = seal(/^aria-[\-\w]+$/);
  const IS_ALLOWED_URI = seal(
    /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
    // eslint-disable-line no-useless-escape
  );
  const IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
  const ATTR_WHITESPACE = seal(
    /[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g
    // eslint-disable-line no-control-regex
  );
  const DOCTYPE_NAME = seal(/^html$/i);
  const CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
  var EXPRESSIONS = /* @__PURE__ */ Object.freeze({
    __proto__: null,
    ARIA_ATTR,
    ATTR_WHITESPACE,
    CUSTOM_ELEMENT,
    DATA_ATTR,
    DOCTYPE_NAME,
    ERB_EXPR,
    IS_ALLOWED_URI,
    IS_SCRIPT_OR_DATA,
    MUSTACHE_EXPR,
    TMPLIT_EXPR
  });
  const NODE_TYPE = {
    element: 1,
    text: 3,
    // Deprecated
    progressingInstruction: 7,
    comment: 8,
    document: 9
  };
  const getGlobal = function getGlobal2() {
    return typeof window === "undefined" ? null : window;
  };
  const _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
    if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") {
      return null;
    }
    let suffix = null;
    const ATTR_NAME = "data-tt-policy-suffix";
    if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) {
      suffix = purifyHostElement.getAttribute(ATTR_NAME);
    }
    const policyName = "dompurify" + (suffix ? "#" + suffix : "");
    try {
      return trustedTypes.createPolicy(policyName, {
        createHTML(html2) {
          return html2;
        },
        createScriptURL(scriptUrl) {
          return scriptUrl;
        }
      });
    } catch (_) {
      console.warn("TrustedTypes policy " + policyName + " could not be created.");
      return null;
    }
  };
  const _createHooksMap = function _createHooksMap2() {
    return {
      afterSanitizeAttributes: [],
      afterSanitizeElements: [],
      afterSanitizeShadowDOM: [],
      beforeSanitizeAttributes: [],
      beforeSanitizeElements: [],
      beforeSanitizeShadowDOM: [],
      uponSanitizeAttribute: [],
      uponSanitizeElement: [],
      uponSanitizeShadowNode: []
    };
  };
  function createDOMPurify() {
    let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
    const DOMPurify = (root) => createDOMPurify(root);
    DOMPurify.version = "3.2.5";
    DOMPurify.removed = [];
    if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
      DOMPurify.isSupported = false;
      return DOMPurify;
    }
    let {
      document
    } = window2;
    const originalDocument = document;
    const currentScript = originalDocument.currentScript;
    const {
      DocumentFragment,
      HTMLTemplateElement,
      Node,
      Element,
      NodeFilter,
      NamedNodeMap = window2.NamedNodeMap || window2.MozNamedAttrMap,
      HTMLFormElement,
      DOMParser,
      trustedTypes
    } = window2;
    const ElementPrototype = Element.prototype;
    const cloneNode = lookupGetter(ElementPrototype, "cloneNode");
    const remove = lookupGetter(ElementPrototype, "remove");
    const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
    const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
    const getParentNode = lookupGetter(ElementPrototype, "parentNode");
    if (typeof HTMLTemplateElement === "function") {
      const template = document.createElement("template");
      if (template.content && template.content.ownerDocument) {
        document = template.content.ownerDocument;
      }
    }
    let trustedTypesPolicy;
    let emptyHTML = "";
    const {
      implementation,
      createNodeIterator,
      createDocumentFragment,
      getElementsByTagName
    } = document;
    const {
      importNode
    } = originalDocument;
    let hooks = _createHooksMap();
    DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
    const {
      MUSTACHE_EXPR: MUSTACHE_EXPR2,
      ERB_EXPR: ERB_EXPR2,
      TMPLIT_EXPR: TMPLIT_EXPR2,
      DATA_ATTR: DATA_ATTR2,
      ARIA_ATTR: ARIA_ATTR2,
      IS_SCRIPT_OR_DATA: IS_SCRIPT_OR_DATA2,
      ATTR_WHITESPACE: ATTR_WHITESPACE2,
      CUSTOM_ELEMENT: CUSTOM_ELEMENT2
    } = EXPRESSIONS;
    let {
      IS_ALLOWED_URI: IS_ALLOWED_URI$1
    } = EXPRESSIONS;
    let ALLOWED_TAGS = null;
    const DEFAULT_ALLOWED_TAGS = addToSet({}, [...html$1, ...svg$1, ...svgFilters, ...mathMl$1, ...text]);
    let ALLOWED_ATTR = null;
    const DEFAULT_ALLOWED_ATTR = addToSet({}, [...html, ...svg, ...mathMl, ...xml]);
    let CUSTOM_ELEMENT_HANDLING = Object.seal(create(null, {
      tagNameCheck: {
        writable: true,
        configurable: false,
        enumerable: true,
        value: null
      },
      attributeNameCheck: {
        writable: true,
        configurable: false,
        enumerable: true,
        value: null
      },
      allowCustomizedBuiltInElements: {
        writable: true,
        configurable: false,
        enumerable: true,
        value: false
      }
    }));
    let FORBID_TAGS = null;
    let FORBID_ATTR = null;
    let ALLOW_ARIA_ATTR = true;
    let ALLOW_DATA_ATTR = true;
    let ALLOW_UNKNOWN_PROTOCOLS = false;
    let ALLOW_SELF_CLOSE_IN_ATTR = true;
    let SAFE_FOR_TEMPLATES = false;
    let SAFE_FOR_XML = true;
    let WHOLE_DOCUMENT = false;
    let SET_CONFIG = false;
    let FORCE_BODY = false;
    let RETURN_DOM = false;
    let RETURN_DOM_FRAGMENT = false;
    let RETURN_TRUSTED_TYPE = false;
    let SANITIZE_DOM = true;
    let SANITIZE_NAMED_PROPS = false;
    const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
    let KEEP_CONTENT = true;
    let IN_PLACE = false;
    let USE_PROFILES = {};
    let FORBID_CONTENTS = null;
    const DEFAULT_FORBID_CONTENTS = addToSet({}, ["annotation-xml", "audio", "colgroup", "desc", "foreignobject", "head", "iframe", "math", "mi", "mn", "mo", "ms", "mtext", "noembed", "noframes", "noscript", "plaintext", "script", "style", "svg", "template", "thead", "title", "video", "xmp"]);
    let DATA_URI_TAGS = null;
    const DEFAULT_DATA_URI_TAGS = addToSet({}, ["audio", "video", "img", "source", "image", "track"]);
    let URI_SAFE_ATTRIBUTES = null;
    const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, ["alt", "class", "for", "id", "label", "name", "pattern", "placeholder", "role", "summary", "title", "value", "style", "xmlns"]);
    const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
    const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
    const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
    let NAMESPACE = HTML_NAMESPACE;
    let IS_EMPTY_INPUT = false;
    let ALLOWED_NAMESPACES = null;
    const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [MATHML_NAMESPACE, SVG_NAMESPACE, HTML_NAMESPACE], stringToString);
    let MATHML_TEXT_INTEGRATION_POINTS = addToSet({}, ["mi", "mo", "mn", "ms", "mtext"]);
    let HTML_INTEGRATION_POINTS = addToSet({}, ["annotation-xml"]);
    const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, ["title", "style", "font", "a", "script"]);
    let PARSER_MEDIA_TYPE = null;
    const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
    const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
    let transformCaseFunc = null;
    let CONFIG = null;
    const formElement = document.createElement("form");
    const isRegexOrFunction = function isRegexOrFunction2(testValue) {
      return testValue instanceof RegExp || testValue instanceof Function;
    };
    const _parseConfig = function _parseConfig2() {
      let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
      if (CONFIG && CONFIG === cfg) {
        return;
      }
      if (!cfg || typeof cfg !== "object") {
        cfg = {};
      }
      cfg = clone(cfg);
      PARSER_MEDIA_TYPE = // eslint-disable-next-line unicorn/prefer-includes
      SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
      transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
      ALLOWED_TAGS = objectHasOwnProperty(cfg, "ALLOWED_TAGS") ? addToSet({}, cfg.ALLOWED_TAGS, transformCaseFunc) : DEFAULT_ALLOWED_TAGS;
      ALLOWED_ATTR = objectHasOwnProperty(cfg, "ALLOWED_ATTR") ? addToSet({}, cfg.ALLOWED_ATTR, transformCaseFunc) : DEFAULT_ALLOWED_ATTR;
      ALLOWED_NAMESPACES = objectHasOwnProperty(cfg, "ALLOWED_NAMESPACES") ? addToSet({}, cfg.ALLOWED_NAMESPACES, stringToString) : DEFAULT_ALLOWED_NAMESPACES;
      URI_SAFE_ATTRIBUTES = objectHasOwnProperty(cfg, "ADD_URI_SAFE_ATTR") ? addToSet(clone(DEFAULT_URI_SAFE_ATTRIBUTES), cfg.ADD_URI_SAFE_ATTR, transformCaseFunc) : DEFAULT_URI_SAFE_ATTRIBUTES;
      DATA_URI_TAGS = objectHasOwnProperty(cfg, "ADD_DATA_URI_TAGS") ? addToSet(clone(DEFAULT_DATA_URI_TAGS), cfg.ADD_DATA_URI_TAGS, transformCaseFunc) : DEFAULT_DATA_URI_TAGS;
      FORBID_CONTENTS = objectHasOwnProperty(cfg, "FORBID_CONTENTS") ? addToSet({}, cfg.FORBID_CONTENTS, transformCaseFunc) : DEFAULT_FORBID_CONTENTS;
      FORBID_TAGS = objectHasOwnProperty(cfg, "FORBID_TAGS") ? addToSet({}, cfg.FORBID_TAGS, transformCaseFunc) : {};
      FORBID_ATTR = objectHasOwnProperty(cfg, "FORBID_ATTR") ? addToSet({}, cfg.FORBID_ATTR, transformCaseFunc) : {};
      USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES : false;
      ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
      ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
      ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
      ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
      SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
      SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
      WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
      RETURN_DOM = cfg.RETURN_DOM || false;
      RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
      RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
      FORCE_BODY = cfg.FORCE_BODY || false;
      SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
      SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
      KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
      IN_PLACE = cfg.IN_PLACE || false;
      IS_ALLOWED_URI$1 = cfg.ALLOWED_URI_REGEXP || IS_ALLOWED_URI;
      NAMESPACE = cfg.NAMESPACE || HTML_NAMESPACE;
      MATHML_TEXT_INTEGRATION_POINTS = cfg.MATHML_TEXT_INTEGRATION_POINTS || MATHML_TEXT_INTEGRATION_POINTS;
      HTML_INTEGRATION_POINTS = cfg.HTML_INTEGRATION_POINTS || HTML_INTEGRATION_POINTS;
      CUSTOM_ELEMENT_HANDLING = cfg.CUSTOM_ELEMENT_HANDLING || {};
      if (cfg.CUSTOM_ELEMENT_HANDLING && isRegexOrFunction(cfg.CUSTOM_ELEMENT_HANDLING.tagNameCheck)) {
        CUSTOM_ELEMENT_HANDLING.tagNameCheck = cfg.CUSTOM_ELEMENT_HANDLING.tagNameCheck;
      }
      if (cfg.CUSTOM_ELEMENT_HANDLING && isRegexOrFunction(cfg.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)) {
        CUSTOM_ELEMENT_HANDLING.attributeNameCheck = cfg.CUSTOM_ELEMENT_HANDLING.attributeNameCheck;
      }
      if (cfg.CUSTOM_ELEMENT_HANDLING && typeof cfg.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements === "boolean") {
        CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = cfg.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements;
      }
      if (SAFE_FOR_TEMPLATES) {
        ALLOW_DATA_ATTR = false;
      }
      if (RETURN_DOM_FRAGMENT) {
        RETURN_DOM = true;
      }
      if (USE_PROFILES) {
        ALLOWED_TAGS = addToSet({}, text);
        ALLOWED_ATTR = [];
        if (USE_PROFILES.html === true) {
          addToSet(ALLOWED_TAGS, html$1);
          addToSet(ALLOWED_ATTR, html);
        }
        if (USE_PROFILES.svg === true) {
          addToSet(ALLOWED_TAGS, svg$1);
          addToSet(ALLOWED_ATTR, svg);
          addToSet(ALLOWED_ATTR, xml);
        }
        if (USE_PROFILES.svgFilters === true) {
          addToSet(ALLOWED_TAGS, svgFilters);
          addToSet(ALLOWED_ATTR, svg);
          addToSet(ALLOWED_ATTR, xml);
        }
        if (USE_PROFILES.mathMl === true) {
          addToSet(ALLOWED_TAGS, mathMl$1);
          addToSet(ALLOWED_ATTR, mathMl);
          addToSet(ALLOWED_ATTR, xml);
        }
      }
      if (cfg.ADD_TAGS) {
        if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) {
          ALLOWED_TAGS = clone(ALLOWED_TAGS);
        }
        addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
      }
      if (cfg.ADD_ATTR) {
        if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) {
          ALLOWED_ATTR = clone(ALLOWED_ATTR);
        }
        addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
      }
      if (cfg.ADD_URI_SAFE_ATTR) {
        addToSet(URI_SAFE_ATTRIBUTES, cfg.ADD_URI_SAFE_ATTR, transformCaseFunc);
      }
      if (cfg.FORBID_CONTENTS) {
        if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) {
          FORBID_CONTENTS = clone(FORBID_CONTENTS);
        }
        addToSet(FORBID_CONTENTS, cfg.FORBID_CONTENTS, transformCaseFunc);
      }
      if (KEEP_CONTENT) {
        ALLOWED_TAGS["#text"] = true;
      }
      if (WHOLE_DOCUMENT) {
        addToSet(ALLOWED_TAGS, ["html", "head", "body"]);
      }
      if (ALLOWED_TAGS.table) {
        addToSet(ALLOWED_TAGS, ["tbody"]);
        delete FORBID_TAGS.tbody;
      }
      if (cfg.TRUSTED_TYPES_POLICY) {
        if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") {
          throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
        }
        if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") {
          throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
        }
        trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
        emptyHTML = trustedTypesPolicy.createHTML("");
      } else {
        if (trustedTypesPolicy === void 0) {
          trustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
        }
        if (trustedTypesPolicy !== null && typeof emptyHTML === "string") {
          emptyHTML = trustedTypesPolicy.createHTML("");
        }
      }
      if (freeze) {
        freeze(cfg);
      }
      CONFIG = cfg;
    };
    const ALL_SVG_TAGS = addToSet({}, [...svg$1, ...svgFilters, ...svgDisallowed]);
    const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
    const _checkValidNamespace = function _checkValidNamespace2(element) {
      let parent = getParentNode(element);
      if (!parent || !parent.tagName) {
        parent = {
          namespaceURI: NAMESPACE,
          tagName: "template"
        };
      }
      const tagName = stringToLowerCase(element.tagName);
      const parentTagName = stringToLowerCase(parent.tagName);
      if (!ALLOWED_NAMESPACES[element.namespaceURI]) {
        return false;
      }
      if (element.namespaceURI === SVG_NAMESPACE) {
        if (parent.namespaceURI === HTML_NAMESPACE) {
          return tagName === "svg";
        }
        if (parent.namespaceURI === MATHML_NAMESPACE) {
          return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
        }
        return Boolean(ALL_SVG_TAGS[tagName]);
      }
      if (element.namespaceURI === MATHML_NAMESPACE) {
        if (parent.namespaceURI === HTML_NAMESPACE) {
          return tagName === "math";
        }
        if (parent.namespaceURI === SVG_NAMESPACE) {
          return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
        }
        return Boolean(ALL_MATHML_TAGS[tagName]);
      }
      if (element.namespaceURI === HTML_NAMESPACE) {
        if (parent.namespaceURI === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) {
          return false;
        }
        if (parent.namespaceURI === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) {
          return false;
        }
        return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
      }
      if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && ALLOWED_NAMESPACES[element.namespaceURI]) {
        return true;
      }
      return false;
    };
    const _forceRemove = function _forceRemove2(node) {
      arrayPush(DOMPurify.removed, {
        element: node
      });
      try {
        getParentNode(node).removeChild(node);
      } catch (_) {
        remove(node);
      }
    };
    const _removeAttribute = function _removeAttribute2(name, element) {
      try {
        arrayPush(DOMPurify.removed, {
          attribute: element.getAttributeNode(name),
          from: element
        });
      } catch (_) {
        arrayPush(DOMPurify.removed, {
          attribute: null,
          from: element
        });
      }
      element.removeAttribute(name);
      if (name === "is") {
        if (RETURN_DOM || RETURN_DOM_FRAGMENT) {
          try {
            _forceRemove(element);
          } catch (_) {
          }
        } else {
          try {
            element.setAttribute(name, "");
          } catch (_) {
          }
        }
      }
    };
    const _initDocument = function _initDocument2(dirty) {
      let doc = null;
      let leadingWhitespace = null;
      if (FORCE_BODY) {
        dirty = "<remove></remove>" + dirty;
      } else {
        const matches = stringMatch(dirty, /^[\r\n\t ]+/);
        leadingWhitespace = matches && matches[0];
      }
      if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) {
        dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
      }
      const dirtyPayload = trustedTypesPolicy ? trustedTypesPolicy.createHTML(dirty) : dirty;
      if (NAMESPACE === HTML_NAMESPACE) {
        try {
          doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
        } catch (_) {
        }
      }
      if (!doc || !doc.documentElement) {
        doc = implementation.createDocument(NAMESPACE, "template", null);
        try {
          doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
        } catch (_) {
        }
      }
      const body = doc.body || doc.documentElement;
      if (dirty && leadingWhitespace) {
        body.insertBefore(document.createTextNode(leadingWhitespace), body.childNodes[0] || null);
      }
      if (NAMESPACE === HTML_NAMESPACE) {
        return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
      }
      return WHOLE_DOCUMENT ? doc.documentElement : body;
    };
    const _createNodeIterator = function _createNodeIterator2(root) {
      return createNodeIterator.call(
        root.ownerDocument || root,
        root,
        // eslint-disable-next-line no-bitwise
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION,
        null
      );
    };
    const _isClobbered = function _isClobbered2(element) {
      return element instanceof HTMLFormElement && (typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || !(element.attributes instanceof NamedNodeMap) || typeof element.removeAttribute !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function");
    };
    const _isNode = function _isNode2(value) {
      return typeof Node === "function" && value instanceof Node;
    };
    function _executeHooks(hooks2, currentNode, data) {
      arrayForEach(hooks2, (hook) => {
        hook.call(DOMPurify, currentNode, data, CONFIG);
      });
    }
    const _sanitizeElements = function _sanitizeElements2(currentNode) {
      let content = null;
      _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }
      const tagName = transformCaseFunc(currentNode.nodeName);
      _executeHooks(hooks.uponSanitizeElement, currentNode, {
        tagName,
        allowedTags: ALLOWED_TAGS
      });
      if (currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(/<[/\w!]/g, currentNode.innerHTML) && regExpTest(/<[/\w!]/g, currentNode.textContent)) {
        _forceRemove(currentNode);
        return true;
      }
      if (currentNode.nodeType === NODE_TYPE.progressingInstruction) {
        _forceRemove(currentNode);
        return true;
      }
      if (SAFE_FOR_XML && currentNode.nodeType === NODE_TYPE.comment && regExpTest(/<[/\w]/g, currentNode.data)) {
        _forceRemove(currentNode);
        return true;
      }
      if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
        if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName)) {
          if (CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof RegExp && regExpTest(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) {
            return false;
          }
          if (CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof Function && CUSTOM_ELEMENT_HANDLING.tagNameCheck(tagName)) {
            return false;
          }
        }
        if (KEEP_CONTENT && !FORBID_CONTENTS[tagName]) {
          const parentNode = getParentNode(currentNode) || currentNode.parentNode;
          const childNodes = getChildNodes(currentNode) || currentNode.childNodes;
          if (childNodes && parentNode) {
            const childCount = childNodes.length;
            for (let i = childCount - 1; i >= 0; --i) {
              const childClone = cloneNode(childNodes[i], true);
              childClone.__removalCount = (currentNode.__removalCount || 0) + 1;
              parentNode.insertBefore(childClone, getNextSibling(currentNode));
            }
          }
        }
        _forceRemove(currentNode);
        return true;
      }
      if (currentNode instanceof Element && !_checkValidNamespace(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }
      if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(/<\/no(script|embed|frames)/i, currentNode.innerHTML)) {
        _forceRemove(currentNode);
        return true;
      }
      if (SAFE_FOR_TEMPLATES && currentNode.nodeType === NODE_TYPE.text) {
        content = currentNode.textContent;
        arrayForEach([MUSTACHE_EXPR2, ERB_EXPR2, TMPLIT_EXPR2], (expr) => {
          content = stringReplace(content, expr, " ");
        });
        if (currentNode.textContent !== content) {
          arrayPush(DOMPurify.removed, {
            element: currentNode.cloneNode()
          });
          currentNode.textContent = content;
        }
      }
      _executeHooks(hooks.afterSanitizeElements, currentNode, null);
      return false;
    };
    const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
      if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document || value in formElement)) {
        return false;
      }
      if (ALLOW_DATA_ATTR && !FORBID_ATTR[lcName] && regExpTest(DATA_ATTR2, lcName)) ;
      else if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR2, lcName)) ;
      else if (!ALLOWED_ATTR[lcName] || FORBID_ATTR[lcName]) {
        if (
          // First condition does a very basic check if a) it's basically a valid custom element tagname AND
          // b) if the tagName passes whatever the user has configured for CUSTOM_ELEMENT_HANDLING.tagNameCheck
          // and c) if the attribute name passes whatever the user has configured for CUSTOM_ELEMENT_HANDLING.attributeNameCheck
          _isBasicCustomElement(lcTag) && (CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof RegExp && regExpTest(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) || CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof Function && CUSTOM_ELEMENT_HANDLING.tagNameCheck(lcTag)) && (CUSTOM_ELEMENT_HANDLING.attributeNameCheck instanceof RegExp && regExpTest(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName) || CUSTOM_ELEMENT_HANDLING.attributeNameCheck instanceof Function && CUSTOM_ELEMENT_HANDLING.attributeNameCheck(lcName)) || // Alternative, second condition checks if it's an `is`-attribute, AND
          // the value passes whatever the user has configured for CUSTOM_ELEMENT_HANDLING.tagNameCheck
          lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && (CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof RegExp && regExpTest(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value) || CUSTOM_ELEMENT_HANDLING.tagNameCheck instanceof Function && CUSTOM_ELEMENT_HANDLING.tagNameCheck(value))
        ) ;
        else {
          return false;
        }
      } else if (URI_SAFE_ATTRIBUTES[lcName]) ;
      else if (regExpTest(IS_ALLOWED_URI$1, stringReplace(value, ATTR_WHITESPACE2, ""))) ;
      else if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) ;
      else if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA2, stringReplace(value, ATTR_WHITESPACE2, ""))) ;
      else if (value) {
        return false;
      } else ;
      return true;
    };
    const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
      return tagName !== "annotation-xml" && stringMatch(tagName, CUSTOM_ELEMENT2);
    };
    const _sanitizeAttributes = function _sanitizeAttributes2(currentNode) {
      _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
      const {
        attributes
      } = currentNode;
      if (!attributes || _isClobbered(currentNode)) {
        return;
      }
      const hookEvent = {
        attrName: "",
        attrValue: "",
        keepAttr: true,
        allowedAttributes: ALLOWED_ATTR,
        forceKeepAttr: void 0
      };
      let l = attributes.length;
      while (l--) {
        const attr = attributes[l];
        const {
          name,
          namespaceURI,
          value: attrValue
        } = attr;
        const lcName = transformCaseFunc(name);
        let value = name === "value" ? attrValue : stringTrim(attrValue);
        hookEvent.attrName = lcName;
        hookEvent.attrValue = value;
        hookEvent.keepAttr = true;
        hookEvent.forceKeepAttr = void 0;
        _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
        value = hookEvent.attrValue;
        if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name")) {
          _removeAttribute(name, currentNode);
          value = SANITIZE_NAMED_PROPS_PREFIX + value;
        }
        if (SAFE_FOR_XML && regExpTest(/((--!?|])>)|<\/(style|title)/i, value)) {
          _removeAttribute(name, currentNode);
          continue;
        }
        if (hookEvent.forceKeepAttr) {
          continue;
        }
        _removeAttribute(name, currentNode);
        if (!hookEvent.keepAttr) {
          continue;
        }
        if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(/\/>/i, value)) {
          _removeAttribute(name, currentNode);
          continue;
        }
        if (SAFE_FOR_TEMPLATES) {
          arrayForEach([MUSTACHE_EXPR2, ERB_EXPR2, TMPLIT_EXPR2], (expr) => {
            value = stringReplace(value, expr, " ");
          });
        }
        const lcTag = transformCaseFunc(currentNode.nodeName);
        if (!_isValidAttribute(lcTag, lcName, value)) {
          continue;
        }
        if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function") {
          if (namespaceURI) ;
          else {
            switch (trustedTypes.getAttributeType(lcTag, lcName)) {
              case "TrustedHTML": {
                value = trustedTypesPolicy.createHTML(value);
                break;
              }
              case "TrustedScriptURL": {
                value = trustedTypesPolicy.createScriptURL(value);
                break;
              }
            }
          }
        }
        try {
          if (namespaceURI) {
            currentNode.setAttributeNS(namespaceURI, name, value);
          } else {
            currentNode.setAttribute(name, value);
          }
          if (_isClobbered(currentNode)) {
            _forceRemove(currentNode);
          } else {
            arrayPop(DOMPurify.removed);
          }
        } catch (_) {
        }
      }
      _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
    };
    const _sanitizeShadowDOM = function _sanitizeShadowDOM2(fragment) {
      let shadowNode = null;
      const shadowIterator = _createNodeIterator(fragment);
      _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
      while (shadowNode = shadowIterator.nextNode()) {
        _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
        _sanitizeElements(shadowNode);
        _sanitizeAttributes(shadowNode);
        if (shadowNode.content instanceof DocumentFragment) {
          _sanitizeShadowDOM2(shadowNode.content);
        }
      }
      _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
    };
    DOMPurify.sanitize = function(dirty) {
      let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
      let body = null;
      let importedNode = null;
      let currentNode = null;
      let returnNode = null;
      IS_EMPTY_INPUT = !dirty;
      if (IS_EMPTY_INPUT) {
        dirty = "<!-->";
      }
      if (typeof dirty !== "string" && !_isNode(dirty)) {
        if (typeof dirty.toString === "function") {
          dirty = dirty.toString();
          if (typeof dirty !== "string") {
            throw typeErrorCreate("dirty is not a string, aborting");
          }
        } else {
          throw typeErrorCreate("toString is not a function");
        }
      }
      if (!DOMPurify.isSupported) {
        return dirty;
      }
      if (!SET_CONFIG) {
        _parseConfig(cfg);
      }
      DOMPurify.removed = [];
      if (typeof dirty === "string") {
        IN_PLACE = false;
      }
      if (IN_PLACE) {
        if (dirty.nodeName) {
          const tagName = transformCaseFunc(dirty.nodeName);
          if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
            throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
          }
        }
      } else if (dirty instanceof Node) {
        body = _initDocument("<!---->");
        importedNode = body.ownerDocument.importNode(dirty, true);
        if (importedNode.nodeType === NODE_TYPE.element && importedNode.nodeName === "BODY") {
          body = importedNode;
        } else if (importedNode.nodeName === "HTML") {
          body = importedNode;
        } else {
          body.appendChild(importedNode);
        }
      } else {
        if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && // eslint-disable-next-line unicorn/prefer-includes
        dirty.indexOf("<") === -1) {
          return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? trustedTypesPolicy.createHTML(dirty) : dirty;
        }
        body = _initDocument(dirty);
        if (!body) {
          return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
        }
      }
      if (body && FORCE_BODY) {
        _forceRemove(body.firstChild);
      }
      const nodeIterator = _createNodeIterator(IN_PLACE ? dirty : body);
      while (currentNode = nodeIterator.nextNode()) {
        _sanitizeElements(currentNode);
        _sanitizeAttributes(currentNode);
        if (currentNode.content instanceof DocumentFragment) {
          _sanitizeShadowDOM(currentNode.content);
        }
      }
      if (IN_PLACE) {
        return dirty;
      }
      if (RETURN_DOM) {
        if (RETURN_DOM_FRAGMENT) {
          returnNode = createDocumentFragment.call(body.ownerDocument);
          while (body.firstChild) {
            returnNode.appendChild(body.firstChild);
          }
        } else {
          returnNode = body;
        }
        if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) {
          returnNode = importNode.call(originalDocument, returnNode, true);
        }
        return returnNode;
      }
      let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
      if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) {
        serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
      }
      if (SAFE_FOR_TEMPLATES) {
        arrayForEach([MUSTACHE_EXPR2, ERB_EXPR2, TMPLIT_EXPR2], (expr) => {
          serializedHTML = stringReplace(serializedHTML, expr, " ");
        });
      }
      return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? trustedTypesPolicy.createHTML(serializedHTML) : serializedHTML;
    };
    DOMPurify.setConfig = function() {
      let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
      _parseConfig(cfg);
      SET_CONFIG = true;
    };
    DOMPurify.clearConfig = function() {
      CONFIG = null;
      SET_CONFIG = false;
    };
    DOMPurify.isValidAttribute = function(tag, attr, value) {
      if (!CONFIG) {
        _parseConfig({});
      }
      const lcTag = transformCaseFunc(tag);
      const lcName = transformCaseFunc(attr);
      return _isValidAttribute(lcTag, lcName, value);
    };
    DOMPurify.addHook = function(entryPoint, hookFunction) {
      if (typeof hookFunction !== "function") {
        return;
      }
      arrayPush(hooks[entryPoint], hookFunction);
    };
    DOMPurify.removeHook = function(entryPoint, hookFunction) {
      if (hookFunction !== void 0) {
        const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
        return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
      }
      return arrayPop(hooks[entryPoint]);
    };
    DOMPurify.removeHooks = function(entryPoint) {
      hooks[entryPoint] = [];
    };
    DOMPurify.removeAllHooks = function() {
      hooks = _createHooksMap();
    };
    return DOMPurify;
  }
  var purify = createDOMPurify();
  const convertToExtensionFormat = (snippet) => {
    const label = snippet.label || snippet.trigger || "";
    return {
      id: snippet._id,
      trigger: snippet.trigger,
      label,
      // Use the processed label
      content: snippet.content,
      category: snippet.category,
      type: snippet.type || "text",
      isFavorite: snippet.isFavorite || false
    };
  };
  const snippetService = {
    // Fetch all snippets from the backend
    async fetchSnippets() {
      const MAX_RETRIES = 3;
      const RETRY_DELAY = 1e3;
      let retries = 0;
      while (retries < MAX_RETRIES) {
        try {
          const authState = await getAuthState();
          if (!authState.token) {
            throw new Error("No auth token available");
          }
          console.log(
            `[LoadFast] Fetching snippets from server (attempt ${retries + 1}/${MAX_RETRIES})...`
          );
          const response = await fetch(`${config.baseUrl}/api/snippets`, {
            headers: {
              Authorization: `Bearer ${authState.token}`,
              "Cache-Control": "no-cache, no-store",
              "Content-Type": "application/json",
              Accept: "application/json"
            },
            credentials: "include",
            cache: "no-store",
            mode: "cors"
          });
          if (!response.ok) {
            throw new Error(`Failed to fetch snippets: ${response.statusText}`);
          }
          const snippets = await response.json();
          const extensionSnippets = snippets.map(convertToExtensionFormat);
          await chrome.storage.local.set({ snippets: extensionSnippets });
          console.log(
            "[LoadFast] Snippets fetched and stored successfully:",
            extensionSnippets.length
          );
          return extensionSnippets;
        } catch (error) {
          retries++;
          console.error(
            `[LoadFast] Error fetching snippets (attempt ${retries}/${MAX_RETRIES}):`,
            error
          );
          if (error instanceof TypeError && error.message === "Failed to fetch") {
            console.log(
              "[LoadFast] Network error when fetching snippets - this could be due to:"
            );
            console.log(
              "- CORS issues: The server may not allow requests from the extension"
            );
            console.log(
              "- Cloudflare blocking: Security rules may be blocking the request"
            );
            console.log(
              "- Server unreachable: The server might be down or DNS issues"
            );
          }
          if (retries >= MAX_RETRIES) {
            console.error(
              "[LoadFast] Maximum retry attempts reached for fetching snippets"
            );
            try {
              const { snippets = [] } = await chrome.storage.local.get(
                "snippets"
              );
              console.log(
                "[LoadFast] Using local snippets as fallback:",
                snippets.length
              );
              return snippets;
            } catch (storageError) {
              console.error(
                "[LoadFast] Failed to get local snippets:",
                storageError
              );
              return [];
            }
          }
          await new Promise(
            (resolve) => setTimeout(resolve, RETRY_DELAY * Math.pow(2, retries - 1))
          );
        }
      }
      return [];
    },
    // Create a new snippet
    async createSnippet(snippetData) {
      const MAX_RETRIES = 3;
      const RETRY_DELAY = 1e3;
      let retries = 0;
      while (retries < MAX_RETRIES) {
        try {
          const authState = await getAuthState();
          if (!authState.token) {
            throw new Error("No auth token available");
          }
          console.log(
            `[LoadFast] Creating snippet (attempt ${retries + 1}/${MAX_RETRIES})...`
          );
          const response = await fetch(`${config.baseUrl}/api/snippets`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authState.token}`,
              "Cache-Control": "no-cache, no-store"
            },
            credentials: "include",
            cache: "no-store",
            mode: "cors",
            body: JSON.stringify({
              ...snippetData,
              content: purify.sanitize(snippetData.content)
            })
          });
          if (!response.ok) {
            throw new Error(`Failed to create snippet: ${response.statusText}`);
          }
          const createdSnippet = await response.json();
          const extensionSnippet = convertToExtensionFormat(createdSnippet);
          const { snippets = [] } = await chrome.storage.local.get("snippets");
          await chrome.storage.local.set({
            snippets: [...snippets, extensionSnippet]
          });
          return extensionSnippet;
        } catch (error) {
          console.error(
            `[LoadFast] Error creating snippet (attempt ${retries + 1}/${MAX_RETRIES}):`,
            error
          );
          if (retries < MAX_RETRIES - 1) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
            retries++;
          } else {
            throw error;
          }
        }
      }
      throw new Error("Failed to create snippet after maximum retries");
    },
    // Update an existing snippet
    async updateSnippet(snippet) {
      const MAX_RETRIES = 3;
      const RETRY_DELAY = 1e3;
      let retries = 0;
      while (retries < MAX_RETRIES) {
        try {
          const authState = await getAuthState();
          if (!authState.token) {
            throw new Error("No auth token available");
          }
          console.log(
            `[LoadFast] Updating snippet (attempt ${retries + 1}/${MAX_RETRIES})...`
          );
          const mongoSnippet = {
            _id: snippet.id,
            trigger: snippet.trigger,
            label: snippet.label,
            // Ensure label is included
            content: purify.sanitize(snippet.content),
            category: snippet.category,
            type: snippet.type,
            isFavorite: snippet.isFavorite
          };
          const response = await fetch(`${config.baseUrl}/api/snippets`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              Authorization: `Bearer ${authState.token}`,
              "Cache-Control": "no-cache, no-store"
            },
            credentials: "include",
            cache: "no-store",
            mode: "cors",
            body: JSON.stringify(mongoSnippet)
          });
          if (!response.ok) {
            throw new Error(`Failed to update snippet: ${response.statusText}`);
          }
          const updatedSnippet = await response.json();
          const extensionSnippet = {
            ...convertToExtensionFormat(updatedSnippet),
            label: updatedSnippet.label || updatedSnippet.trigger
            // Ensure label is never empty
          };
          const { snippets = [] } = await chrome.storage.local.get("snippets");
          const updatedSnippets = snippets.map((s) => {
            if (s.id === extensionSnippet.id) {
              return { ...extensionSnippet };
            }
            return { ...s };
          });
          await chrome.storage.local.set({ snippets: updatedSnippets });
          return extensionSnippet;
        } catch (error) {
          console.error(
            `[LoadFast] Error updating snippet (attempt ${retries + 1}/${MAX_RETRIES}):`,
            error
          );
          if (retries < MAX_RETRIES - 1) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
            retries++;
          } else {
            throw error;
          }
        }
      }
      throw new Error("Failed to update snippet after maximum retries");
    },
    // Delete a snippet
    async deleteSnippet(id) {
      const MAX_RETRIES = 3;
      const RETRY_DELAY = 1e3;
      let retries = 0;
      while (retries < MAX_RETRIES) {
        try {
          const authState = await getAuthState();
          if (!authState.token) {
            throw new Error("No auth token available");
          }
          console.log(
            `[LoadFast] Deleting snippet (attempt ${retries + 1}/${MAX_RETRIES})...`
          );
          const response = await fetch(`${config.baseUrl}/api/snippets/${id}`, {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${authState.token}`,
              "Cache-Control": "no-cache, no-store"
            },
            credentials: "include",
            cache: "no-store",
            mode: "cors"
          });
          if (!response.ok) {
            throw new Error(`Failed to delete snippet: ${response.statusText}`);
          }
          const { snippets = [] } = await chrome.storage.local.get("snippets");
          const updatedSnippets = snippets.filter(
            (snippet) => snippet.id !== id
          );
          await chrome.storage.local.set({ snippets: updatedSnippets });
          return;
        } catch (error) {
          console.error(
            `[LoadFast] Error deleting snippet (attempt ${retries + 1}/${MAX_RETRIES}):`,
            error
          );
          if (retries < MAX_RETRIES - 1) {
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
            retries++;
          } else {
            throw error;
          }
        }
      }
      throw new Error("Failed to delete snippet after maximum retries");
    },
    // Sync snippets between backend and local storage
    async syncSnippets() {
      try {
        const backendSnippets = await this.fetchSnippets();
        const { snippets: localSnippets = [] } = await chrome.storage.local.get(
          "snippets"
        );
        await chrome.storage.local.set({ snippets: backendSnippets });
        return backendSnippets;
      } catch (error) {
        console.error("[LoadFast] Error syncing snippets:", error);
        return [];
      }
    },
    // Get snippets for extension
    async getSnippets() {
      try {
        const { snippets = [] } = await chrome.storage.local.get("snippets");
        return snippets;
      } catch (error) {
        console.error("[LoadFast] Error getting snippets:", error);
        return [];
      }
    },
    // Merge snippets from backend and extension
    async mergeSnippets() {
      try {
        const backendSnippets = await this.fetchSnippets();
        const { snippets: extensionSnippets = [] } = await chrome.storage.local.get("snippets");
        await chrome.storage.local.set({ snippets: backendSnippets });
      } catch (error) {
        console.error("[LoadFast] Error merging snippets:", error);
      }
    }
  };
  background;
  background;
  background;
  const definition = defineBackground(() => {
    console.log("[LoadFast] Background script starting...");
    console.log("[LoadFast] Debug mode:", config.debug);
    const authenticateWithRetry = async (shouldOpenSettings = false) => {
      const MAX_RETRIES = 3;
      const BASE_DELAY = 2e3;
      let retries = 0;
      while (retries < MAX_RETRIES) {
        try {
          console.log(
            `[LoadFast] Authenticating (attempt ${retries + 1}/${MAX_RETRIES})...`
          );
          const isAuthenticated = await authenticateExtension(shouldOpenSettings);
          return isAuthenticated;
        } catch (error) {
          retries++;
          const delay = BASE_DELAY * Math.pow(2, retries - 1);
          console.error(
            `[LoadFast] Authentication attempt ${retries} failed:`,
            error
          );
          if (retries >= MAX_RETRIES) {
            console.error("[LoadFast] All authentication attempts failed");
            return false;
          }
          console.log(`[LoadFast] Retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
      return false;
    };
    authenticateWithRetry(false).then(async (isAuthenticated) => {
      if (isAuthenticated) {
        try {
          await snippetService.syncSnippets();
        } catch (error) {
          console.error("[LoadFast] Initial sync failed:", error);
        }
      } else {
        console.log(
          "[LoadFast] Authentication unsuccessful, using local snippets only"
        );
      }
    }).catch((error) => {
      console.error("[LoadFast] Initial authentication process failed:", error);
    });
    setInterval(async () => {
      const authState = await getAuthState();
      if (authState.isAuthenticated) {
        try {
          await snippetService.syncSnippets();
        } catch (error) {
          console.error("[LoadFast] Periodic sync failed:", error);
        }
      }
    }, 5 * 60 * 1e3);
    browser.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "local" && changes.token) {
        console.log("[LoadFast] Auth token changed, syncing snippets...");
        getAuthState().then(async (authState) => {
          if (authState.isAuthenticated) {
            try {
              await snippetService.syncSnippets();
            } catch (error) {
              console.error("[LoadFast] Sync after token change failed:", error);
            }
          }
        });
      }
    });
    const DEFAULT_SNIPPETS = [
      {
        id: crypto.randomUUID(),
        trigger: ".hi",
        label: "Greeting",
        content: "test",
        category: "Templates",
        type: "text",
        isFavorite: false
      }
    ];
    browser.runtime.onInstalled.addListener(async (details) => {
      console.log("[LoadFast] Extension installed/updated:", details.reason);
      try {
        if (details.reason === "install") {
          console.log("[LoadFast] Initializing extension storage...");
          await browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
          console.log("[LoadFast] Storage initialized successfully");
          const isAuthenticated = await authenticateExtension(true);
          if (isAuthenticated) {
            try {
              for (const snippet of DEFAULT_SNIPPETS) {
                await snippetService.createSnippet(snippet);
              }
              console.log("[LoadFast] Default snippets synced to backend");
            } catch (error) {
              console.error("[LoadFast] Error syncing default snippets:", error);
            }
          }
        } else {
          await authenticateExtension(false);
        }
      } catch (error) {
        console.error("[LoadFast] Error managing storage:", error);
      }
      try {
        browser.storage.local.get(["snippets"], (result2) => {
          if (!result2.snippets || result2.snippets.length === 0) {
            console.log("[LoadFast] Initializing default snippets...");
            browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
          }
        });
      } catch (error) {
        console.error("[LoadFast] Error initializing default snippets:", error);
      }
    });
    const initializedTabs = /* @__PURE__ */ new Set();
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      var _a2, _b2, _c;
      {
        console.log("[LoadFast Debug] Message received:", {
          message,
          sender,
          tab: (_a2 = sender.tab) == null ? void 0 : _a2.id,
          url: (_b2 = sender.tab) == null ? void 0 : _b2.url
        });
      }
      if (message.type === "CHECK_AUTH_STATUS") {
        checkAuthStatus().then((isAuthenticated) => {
          sendResponse({ isAuthenticated });
        });
        return true;
      }
      if (message.type === "GET_SNIPPETS") {
        console.log("[LoadFast] Received GET_SNIPPETS request");
        browser.storage.local.get(["snippets"], (result2) => {
          if (browser.runtime.lastError) {
            console.error(
              "[LoadFast] Error fetching snippets:",
              browser.runtime.lastError
            );
            sendResponse({ error: browser.runtime.lastError });
            return;
          }
          let snippets = Array.isArray(result2.snippets) ? result2.snippets : [];
          console.log("[LoadFast] Raw snippets from storage:", result2.snippets);
          console.log("[LoadFast] Processed snippets array:", snippets);
          if (snippets.length === 0) {
            snippets = DEFAULT_SNIPPETS;
            browser.storage.local.set({ snippets: DEFAULT_SNIPPETS });
            console.log(
              "[LoadFast] No snippets found, using defaults:",
              DEFAULT_SNIPPETS
            );
          }
          console.log("[LoadFast] Sending snippets to content script:", snippets);
          sendResponse({ snippets });
        });
        return true;
      }
      if (message.type === "STORE_AUTH_TOKEN") {
        (async () => {
          var _a3;
          console.log("[LoadFast] Storing permanent auth token...");
          if (!((_a3 = message.token) == null ? void 0 : _a3.trim())) {
            console.error("[LoadFast] No token provided");
            sendResponse({ success: false, error: "No token provided" });
            return;
          }
          try {
            const isValid = await verifyToken(message.token);
            if (isValid) {
              console.log("[LoadFast] Token verified successfully");
              try {
                await snippetService.syncSnippets();
                sendResponse({ success: true });
              } catch (error) {
                console.error(
                  "[LoadFast] Error syncing after token store:",
                  error
                );
                sendResponse({ success: true });
              }
            } else {
              console.error("[LoadFast] Token verification failed");
              await browser.storage.local.remove([
                "token",
                "isAuthenticated",
                "hasAccess",
                "isSubscribed",
                "userEmail"
              ]);
              sendResponse({ success: false, error: "Invalid token" });
            }
          } catch (error) {
            console.error("[LoadFast] Token verification error:", error);
            sendResponse({ success: false, error: "Token verification error" });
          }
        })();
        return true;
      }
      if (message.type === "VERIFY_AUTH") {
        checkAuthStatus().then((isAuthenticated) => {
          sendResponse({ isAuthenticated });
        }).catch((error) => {
          console.error("[LoadFast] Error verifying auth:", error);
          sendResponse({ isAuthenticated: false });
        });
        return true;
      }
      if (message.type === "INIT_CONTENT_SCRIPT") {
        const tabId = (_c = sender.tab) == null ? void 0 : _c.id;
        if (tabId && !initializedTabs.has(tabId)) {
          initializedTabs.add(tabId);
          console.log(`[LoadFast] Tab ${tabId} initialized for the first time`);
          sendResponse({ success: true });
        } else if (tabId) {
          console.log(`[LoadFast] Tab ${tabId} already initialized`);
          sendResponse({ success: true, alreadyInitialized: true });
        }
        return true;
      }
      if (message.type === "RELOAD_POPUP") {
        browser.runtime.sendMessage({ type: "EXTENSION_UPDATED" });
        return true;
      }
    });
    browser.tabs.onRemoved.addListener((tabId) => {
      initializedTabs.delete(tabId);
      console.log(`[LoadFast] Cleaned up tab ${tabId}`);
    });
  });
  background;
  function initPlugins() {
  }
  var _MatchPattern = class {
    constructor(matchPattern) {
      if (matchPattern === "<all_urls>") {
        this.isAllUrls = true;
        this.protocolMatches = [..._MatchPattern.PROTOCOLS];
        this.hostnameMatch = "*";
        this.pathnameMatch = "*";
      } else {
        const groups = /(.*):\/\/(.*?)(\/.*)/.exec(matchPattern);
        if (groups == null)
          throw new InvalidMatchPattern(matchPattern, "Incorrect format");
        const [_, protocol, hostname, pathname] = groups;
        validateProtocol(matchPattern, protocol);
        validateHostname(matchPattern, hostname);
        this.protocolMatches = protocol === "*" ? ["http", "https"] : [protocol];
        this.hostnameMatch = hostname;
        this.pathnameMatch = pathname;
      }
    }
    includes(url) {
      if (this.isAllUrls)
        return true;
      const u = typeof url === "string" ? new URL(url) : url instanceof Location ? new URL(url.href) : url;
      return !!this.protocolMatches.find((protocol) => {
        if (protocol === "http")
          return this.isHttpMatch(u);
        if (protocol === "https")
          return this.isHttpsMatch(u);
        if (protocol === "file")
          return this.isFileMatch(u);
        if (protocol === "ftp")
          return this.isFtpMatch(u);
        if (protocol === "urn")
          return this.isUrnMatch(u);
      });
    }
    isHttpMatch(url) {
      return url.protocol === "http:" && this.isHostPathMatch(url);
    }
    isHttpsMatch(url) {
      return url.protocol === "https:" && this.isHostPathMatch(url);
    }
    isHostPathMatch(url) {
      if (!this.hostnameMatch || !this.pathnameMatch)
        return false;
      const hostnameMatchRegexs = [
        this.convertPatternToRegex(this.hostnameMatch),
        this.convertPatternToRegex(this.hostnameMatch.replace(/^\*\./, ""))
      ];
      const pathnameMatchRegex = this.convertPatternToRegex(this.pathnameMatch);
      return !!hostnameMatchRegexs.find((regex) => regex.test(url.hostname)) && pathnameMatchRegex.test(url.pathname);
    }
    isFileMatch(url) {
      throw Error("Not implemented: file:// pattern matching. Open a PR to add support");
    }
    isFtpMatch(url) {
      throw Error("Not implemented: ftp:// pattern matching. Open a PR to add support");
    }
    isUrnMatch(url) {
      throw Error("Not implemented: urn:// pattern matching. Open a PR to add support");
    }
    convertPatternToRegex(pattern) {
      const escaped = this.escapeForRegex(pattern);
      const starsReplaced = escaped.replace(/\\\*/g, ".*");
      return RegExp(`^${starsReplaced}$`);
    }
    escapeForRegex(string) {
      return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  };
  var MatchPattern = _MatchPattern;
  MatchPattern.PROTOCOLS = ["http", "https", "file", "ftp", "urn"];
  var InvalidMatchPattern = class extends Error {
    constructor(matchPattern, reason) {
      super(`Invalid match pattern "${matchPattern}": ${reason}`);
    }
  };
  function validateProtocol(matchPattern, protocol) {
    if (!MatchPattern.PROTOCOLS.includes(protocol) && protocol !== "*")
      throw new InvalidMatchPattern(
        matchPattern,
        `${protocol} not a valid protocol (${MatchPattern.PROTOCOLS.join(", ")})`
      );
  }
  function validateHostname(matchPattern, hostname) {
    if (hostname.includes(":"))
      throw new InvalidMatchPattern(matchPattern, `Hostname cannot include a port`);
    if (hostname.includes("*") && hostname.length > 1 && !hostname.startsWith("*."))
      throw new InvalidMatchPattern(
        matchPattern,
        `If using a wildcard (*), it must go at the start of the hostname`
      );
  }
  function print(method, ...args) {
    if (typeof args[0] === "string") {
      const message = args.shift();
      method(`[wxt] ${message}`, ...args);
    } else {
      method("[wxt]", ...args);
    }
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  let ws;
  function getDevServerWebSocket() {
    if (ws == null) {
      const serverUrl = `${"ws:"}//${"localhost"}:${3001}`;
      logger.debug("Connecting to dev server @", serverUrl);
      ws = new WebSocket(serverUrl, "vite-hmr");
      ws.addWxtEventListener = ws.addEventListener.bind(ws);
      ws.sendCustom = (event, payload) => ws == null ? void 0 : ws.send(JSON.stringify({ type: "custom", event, payload }));
      ws.addEventListener("open", () => {
        logger.debug("Connected to dev server");
      });
      ws.addEventListener("close", () => {
        logger.debug("Disconnected from dev server");
      });
      ws.addEventListener("error", (event) => {
        logger.error("Failed to connect to dev server", event);
      });
      ws.addEventListener("message", (e) => {
        try {
          const message = JSON.parse(e.data);
          if (message.type === "custom") {
            ws == null ? void 0 : ws.dispatchEvent(
              new CustomEvent(message.event, { detail: message.data })
            );
          }
        } catch (err) {
          logger.error("Failed to handle message", err);
        }
      });
    }
    return ws;
  }
  function keepServiceWorkerAlive() {
    setInterval(async () => {
      await browser.runtime.getPlatformInfo();
    }, 5e3);
  }
  function reloadContentScript(payload) {
    const manifest = browser.runtime.getManifest();
    if (manifest.manifest_version == 2) {
      void reloadContentScriptMv2();
    } else {
      void reloadContentScriptMv3(payload);
    }
  }
  async function reloadContentScriptMv3({
    registration,
    contentScript
  }) {
    if (registration === "runtime") {
      await reloadRuntimeContentScriptMv3(contentScript);
    } else {
      await reloadManifestContentScriptMv3(contentScript);
    }
  }
  async function reloadManifestContentScriptMv3(contentScript) {
    const id = `wxt:${contentScript.js[0]}`;
    logger.log("Reloading content script:", contentScript);
    const registered = await browser.scripting.getRegisteredContentScripts();
    logger.debug("Existing scripts:", registered);
    const existing = registered.find((cs) => cs.id === id);
    if (existing) {
      logger.debug("Updating content script", existing);
      await browser.scripting.updateContentScripts([{ ...contentScript, id }]);
    } else {
      logger.debug("Registering new content script...");
      await browser.scripting.registerContentScripts([{ ...contentScript, id }]);
    }
    await reloadTabsForContentScript(contentScript);
  }
  async function reloadRuntimeContentScriptMv3(contentScript) {
    logger.log("Reloading content script:", contentScript);
    const registered = await browser.scripting.getRegisteredContentScripts();
    logger.debug("Existing scripts:", registered);
    const matches = registered.filter((cs) => {
      var _a2, _b2;
      const hasJs = (_a2 = contentScript.js) == null ? void 0 : _a2.find((js) => {
        var _a3;
        return (_a3 = cs.js) == null ? void 0 : _a3.includes(js);
      });
      const hasCss = (_b2 = contentScript.css) == null ? void 0 : _b2.find((css) => {
        var _a3;
        return (_a3 = cs.css) == null ? void 0 : _a3.includes(css);
      });
      return hasJs || hasCss;
    });
    if (matches.length === 0) {
      logger.log(
        "Content script is not registered yet, nothing to reload",
        contentScript
      );
      return;
    }
    await browser.scripting.updateContentScripts(matches);
    await reloadTabsForContentScript(contentScript);
  }
  async function reloadTabsForContentScript(contentScript) {
    const allTabs = await browser.tabs.query({});
    const matchPatterns = contentScript.matches.map(
      (match) => new MatchPattern(match)
    );
    const matchingTabs = allTabs.filter((tab) => {
      const url = tab.url;
      if (!url) return false;
      return !!matchPatterns.find((pattern) => pattern.includes(url));
    });
    await Promise.all(
      matchingTabs.map(async (tab) => {
        try {
          await browser.tabs.reload(tab.id);
        } catch (err) {
          logger.warn("Failed to reload tab:", err);
        }
      })
    );
  }
  async function reloadContentScriptMv2(_payload) {
    throw Error("TODO: reloadContentScriptMv2");
  }
  {
    try {
      const ws2 = getDevServerWebSocket();
      ws2.addWxtEventListener("wxt:reload-extension", () => {
        browser.runtime.reload();
      });
      ws2.addWxtEventListener("wxt:reload-content-script", (event) => {
        reloadContentScript(event.detail);
      });
      if (true) {
        ws2.addEventListener(
          "open",
          () => ws2.sendCustom("wxt:background-initialized")
        );
        keepServiceWorkerAlive();
      }
    } catch (err) {
      logger.error("Failed to setup web socket connection with dev server", err);
    }
    browser.commands.onCommand.addListener((command) => {
      if (command === "wxt:reload-extension") {
        browser.runtime.reload();
      }
    });
  }
  let result;
  try {
    initPlugins();
    result = definition.main();
    if (result instanceof Promise) {
      console.warn(
        "The background's main() function return a promise, but it must be synchronous"
      );
    }
  } catch (err) {
    logger.error("The background crashed on startup!");
    throw err;
  }
  const result$1 = result;
  return result$1;
}();
background;
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYmFja2dyb3VuZC5qcyIsInNvdXJjZXMiOlsiLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3d4dEAwLjIwLjBfQHR5cGVzK25vZGVAMjIuMTQuMF9qaXRpQDIuNC4yX2xpZ2h0bmluZ2Nzc0AxLjI5LjNfcm9sbHVwQDQuMzkuMF90ZXJzZXJANS4zOS4wX3lhbWxAMi43LjEvbm9kZV9tb2R1bGVzL3d4dC9kaXN0L3V0aWxzL2RlZmluZS1iYWNrZ3JvdW5kLm1qcyIsIi4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS9Ad3h0LWRlditicm93c2VyQDAuMC4zMTAvbm9kZV9tb2R1bGVzL0B3eHQtZGV2L2Jyb3dzZXIvc3JjL2luZGV4Lm1qcyIsIi4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS93eHRAMC4yMC4wX0B0eXBlcytub2RlQDIyLjE0LjBfaml0aUAyLjQuMl9saWdodG5pbmdjc3NAMS4yOS4zX3JvbGx1cEA0LjM5LjBfdGVyc2VyQDUuMzkuMF95YW1sQDIuNy4xL25vZGVfbW9kdWxlcy93eHQvZGlzdC9icm93c2VyLm1qcyIsIi4uLy4uL3NyYy9jb25maWcudHMiLCIuLi8uLi9zcmMvbGliL2F1dGgudHMiLCIuLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vZG9tcHVyaWZ5QDMuMi41L25vZGVfbW9kdWxlcy9kb21wdXJpZnkvZGlzdC9wdXJpZnkuZXMubWpzIiwiLi4vLi4vc3JjL2xpYi9zbmlwcGV0U2VydmljZS50cyIsIi4uLy4uL2VudHJ5cG9pbnRzL2JhY2tncm91bmQudHMiLCIuLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vQHdlYmV4dC1jb3JlK21hdGNoLXBhdHRlcm5zQDEuMC4zL25vZGVfbW9kdWxlcy9Ad2ViZXh0LWNvcmUvbWF0Y2gtcGF0dGVybnMvbGliL2luZGV4LmpzIl0sInNvdXJjZXNDb250ZW50IjpbImV4cG9ydCBmdW5jdGlvbiBkZWZpbmVCYWNrZ3JvdW5kKGFyZykge1xuICBpZiAoYXJnID09IG51bGwgfHwgdHlwZW9mIGFyZyA9PT0gXCJmdW5jdGlvblwiKSByZXR1cm4geyBtYWluOiBhcmcgfTtcbiAgcmV0dXJuIGFyZztcbn1cbiIsIi8vICNyZWdpb24gc25pcHBldFxuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBnbG9iYWxUaGlzLmJyb3dzZXI/LnJ1bnRpbWU/LmlkXG4gID8gZ2xvYmFsVGhpcy5icm93c2VyXG4gIDogZ2xvYmFsVGhpcy5jaHJvbWU7XG4vLyAjZW5kcmVnaW9uIHNuaXBwZXRcbiIsImltcG9ydCB7IGJyb3dzZXIgYXMgX2Jyb3dzZXIgfSBmcm9tIFwiQHd4dC1kZXYvYnJvd3NlclwiO1xuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBfYnJvd3NlcjtcbmV4cG9ydCB7fTtcbiIsIi8vIFlvdSBjYW4gdG9nZ2xlIHRoaXMgZHVyaW5nIGRldmVsb3BtZW50XG5leHBvcnQgY29uc3QgaXNEZXZlbG9wbWVudCA9IHByb2Nlc3MuZW52Lk5PREVfRU5WID09PSBcImRldmVsb3BtZW50XCI7XG5cbi8vIERlYnVnIG1vZGUgZm9yIGxvZ2dpbmcgLSB0cnVlIGluIGRldmVsb3BtZW50LCBmYWxzZSBpbiBwcm9kdWN0aW9uXG5leHBvcnQgY29uc3QgaXNEZWJ1ZyA9IHByb2Nlc3MuZW52Lk5PREVfRU5WICE9PSBcInByb2R1Y3Rpb25cIjtcblxuZXhwb3J0IGNvbnN0IGNvbmZpZyA9IHtcbiAgLy8gVXNlIGxvY2FsaG9zdCBpbiBkZXZlbG9wbWVudCwgcHJvZHVjdGlvbiBVUkwgb3RoZXJ3aXNlXG4gIGJhc2VVcmw6IGlzRGV2ZWxvcG1lbnQgPyBcImh0dHA6Ly9sb2NhbGhvc3Q6MzAwMFwiIDogXCJodHRwczovL2xvYWRmYXN0LnN0b3JlXCIsXG4gIGFsbG93ZWRPcmlnaW5zOiBpc0RldmVsb3BtZW50XG4gICAgPyBbXCJodHRwOi8vbG9jYWxob3N0OjMwMDBcIl1cbiAgICA6IFtcImh0dHBzOi8vbG9hZGZhc3Quc3RvcmVcIl0sXG4gIGRlYnVnOiBpc0RlYnVnLFxuICBhdXRoOiB7XG4gICAgZXh0ZW5zaW9uRW5kcG9pbnQ6IFwiL2FwaS9hdXRoL2V4dGVuc2lvblwiLFxuICAgIHJlZnJlc2hJbnRlcnZhbDogMzAgKiA2MCAqIDEwMDAsIC8vIDMwIG1pbnV0ZXMgaW4gbWlsbGlzZWNvbmRzXG4gIH0sXG59O1xuIiwiaW1wb3J0IHsgY29uZmlnIH0gZnJvbSBcIi4uL2NvbmZpZ1wiO1xuXG4vLyBHZXQgdGhlIGJhc2UgVVJMIGJhc2VkIG9uIGVudmlyb25tZW50XG5jb25zdCBnZXRCYXNlVXJsID0gKCkgPT4ge1xuICAvLyBJbiBkZXZlbG9wbWVudCwgdXNlIGxvY2FsaG9zdFxuICBpZiAocHJvY2Vzcy5lbnYuTk9ERV9FTlYgPT09IFwiZGV2ZWxvcG1lbnRcIikge1xuICAgIHJldHVybiBcImh0dHA6Ly9sb2NhbGhvc3Q6MzAwMFwiO1xuICB9XG4gIC8vIEluIHByb2R1Y3Rpb24sIHVzZSB5b3VyIGFjdHVhbCBkb21haW5cbiAgcmV0dXJuIFwiaHR0cHM6Ly9sb2FkZmFzdC5zdG9yZVwiO1xufTtcblxuZXhwb3J0IGludGVyZmFjZSBBdXRoU3RhdGUge1xuICBpc0F1dGhlbnRpY2F0ZWQ6IGJvb2xlYW47XG4gIHRva2VuOiBzdHJpbmcgfCBudWxsO1xuICB1c2VyRW1haWw/OiBzdHJpbmc7XG4gIGhhc0FjY2VzczogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHZlcmlmeVRva2VuKHRva2VuOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgTUFYX1JFVFJJRVMgPSAzO1xuICBjb25zdCBSRVRSWV9ERUxBWSA9IDEwMDA7IC8vIDEgc2Vjb25kXG5cbiAgbGV0IHJldHJpZXMgPSAwO1xuXG4gIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICB0cnkge1xuICAgICAgY29uc29sZS5sb2coXG4gICAgICAgIGBbTG9hZEZhc3RdIFZlcmlmeWluZyB0b2tlbiB3aXRoIHNlcnZlci4uLiAoYXR0ZW1wdCAke1xuICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgIH0vJHtNQVhfUkVUUklFU30pYFxuICAgICAgKTtcbiAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS90b2tlbmAsIHtcbiAgICAgICAgbWV0aG9kOiBcIkdFVFwiLFxuICAgICAgICBoZWFkZXJzOiB7XG4gICAgICAgICAgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIsXG4gICAgICAgICAgQWNjZXB0OiBcImFwcGxpY2F0aW9uL2pzb25cIixcbiAgICAgICAgICBcIngtYXBpLXRva2VuXCI6IHRva2VuLFxuICAgICAgICAgIC8vIEFkZCBjYWNoZSBjb250cm9sIGhlYWRlclxuICAgICAgICAgIFwiQ2FjaGUtQ29udHJvbFwiOiBcIm5vLWNhY2hlLCBuby1zdG9yZVwiLFxuICAgICAgICB9LFxuICAgICAgICAvLyBBZGQgY3JlZGVudGlhbHMgdG8gZW5zdXJlIGNvb2tpZXMgYXJlIHNlbnRcbiAgICAgICAgY3JlZGVudGlhbHM6IFwiaW5jbHVkZVwiLFxuICAgICAgICAvLyBEaXNhYmxlIGNhY2hlXG4gICAgICAgIGNhY2hlOiBcIm5vLXN0b3JlXCIsXG4gICAgICAgIC8vIEFkZCBtb2RlIHRvIGhhbmRsZSBDT1JTXG4gICAgICAgIG1vZGU6IFwiY29yc1wiLFxuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCByZXNwb25zZS5qc29uKCk7XG4gICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gVG9rZW4gdmVyaWZpY2F0aW9uIHJlc3BvbnNlOlwiLCBkYXRhKTtcblxuICAgICAgaWYgKCFyZXNwb25zZS5vaykge1xuICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBUb2tlbiB2ZXJpZmljYXRpb24gZmFpbGVkOlwiLCBkYXRhKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuXG4gICAgICAvLyBDaGVjayBmb3IgdmFsaWQgcmVzcG9uc2UgYWNjb3JkaW5nIHRvIHNlcnZlciBpbXBsZW1lbnRhdGlvblxuICAgICAgY29uc3QgaXNWYWxpZCA9ICEhKGRhdGEudXNlcklkICYmIGRhdGEuaGFzQWNjZXNzKTtcblxuICAgICAgaWYgKGlzVmFsaWQpIHtcbiAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWVkIHN1Y2Nlc3NmdWxseVwiKTtcbiAgICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KHtcbiAgICAgICAgICBpc0F1dGhlbnRpY2F0ZWQ6IHRydWUsXG4gICAgICAgICAgdG9rZW4sXG4gICAgICAgICAgdXNlckVtYWlsOiBkYXRhLmVtYWlsIHx8IFwiVXNlclwiLFxuICAgICAgICAgIGhhc0FjY2VzczogdHJ1ZSxcbiAgICAgICAgfSk7XG5cbiAgICAgICAgLy8gTm90aWZ5IFVJIG9mIHN1Y2Nlc3NmdWwgYXV0aGVudGljYXRpb25cbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2Uoe1xuICAgICAgICAgIHR5cGU6IFwiVVBEQVRFX0FVVEhfU1RBVFVTXCIsXG4gICAgICAgICAgaXNBdXRoZW50aWNhdGVkOiB0cnVlLFxuICAgICAgICB9KTtcblxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cblxuICAgICAgY29uc29sZS5sb2coXG4gICAgICAgIFwiW0xvYWRGYXN0XSBUb2tlbiBpbnZhbGlkIG9yIHVzZXIgZG9lcyBub3QgaGF2ZSBhY2Nlc3M6XCIsXG4gICAgICAgIGRhdGFcbiAgICAgICk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIHJldHJpZXMrKztcbiAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgIGBbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWNhdGlvbiBlcnJvciAoYXR0ZW1wdCAke3JldHJpZXN9LyR7TUFYX1JFVFJJRVN9KTpgLFxuICAgICAgICBlcnJvclxuICAgICAgKTtcblxuICAgICAgLy8gTG9nIGRldGFpbGVkIG5ldHdvcmsgZXJyb3IgaW5mb3JtYXRpb25cbiAgICAgIGlmIChlcnJvciBpbnN0YW5jZW9mIFR5cGVFcnJvciAmJiBlcnJvci5tZXNzYWdlID09PSBcIkZhaWxlZCB0byBmZXRjaFwiKSB7XG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBOZXR3b3JrIGVycm9yIC0gdGhpcyBjb3VsZCBiZSBkdWUgdG86XCIpO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIi0gQ09SUyBpc3N1ZXM6IFRoZSBzZXJ2ZXIgbWF5IG5vdCBhbGxvdyByZXF1ZXN0cyBmcm9tIHRoZSBleHRlbnNpb25cIlxuICAgICAgICApO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIi0gQ2xvdWRmbGFyZSBibG9ja2luZzogU2VjdXJpdHkgcnVsZXMgbWF5IGJlIGJsb2NraW5nIHRoZSByZXF1ZXN0XCJcbiAgICAgICAgKTtcbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgXCItIFNlcnZlciB1bnJlYWNoYWJsZTogVGhlIHNlcnZlciBtaWdodCBiZSBkb3duIG9yIEROUyBpc3N1ZXNcIlxuICAgICAgICApO1xuICAgICAgfVxuXG4gICAgICBpZiAocmV0cmllcyA+PSBNQVhfUkVUUklFUykge1xuICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBNYXhpbXVtIHJldHJ5IGF0dGVtcHRzIHJlYWNoZWRcIik7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgLy8gV2FpdCBiZWZvcmUgcmV0cnlpbmdcbiAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PlxuICAgICAgICBzZXRUaW1lb3V0KHJlc29sdmUsIFJFVFJZX0RFTEFZICogTWF0aC5wb3coMiwgcmV0cmllcyAtIDEpKVxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICByZXR1cm4gZmFsc2U7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjaGVja0F1dGhTdGF0dXMoKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIENoZWNraW5nIGF1dGggc3RhdHVzLi4uXCIpO1xuICAgIGNvbnN0IHN0YXRlID0gYXdhaXQgZ2V0QXV0aFN0YXRlKCk7XG5cbiAgICBpZiAoIXN0YXRlLnRva2VuKSB7XG4gICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gTm8gYXV0aCB0b2tlbiBmb3VuZFwiKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBpZiAoIXN0YXRlLmlzQXV0aGVudGljYXRlZCkge1xuICAgICAgY29uc3QgaXNWYWxpZCA9IGF3YWl0IHZlcmlmeVRva2VuKHN0YXRlLnRva2VuKTtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBBdXRoIHN0YXR1czpcIiwgeyBpc1ZhbGlkIH0pO1xuXG4gICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZSh7XG4gICAgICAgIHR5cGU6IFwiVVBEQVRFX0FVVEhfU1RBVFVTXCIsXG4gICAgICAgIGlzQXV0aGVudGljYXRlZDogaXNWYWxpZCxcbiAgICAgIH0pO1xuXG4gICAgICBpZiAoIWlzVmFsaWQpIHtcbiAgICAgICAgYXdhaXQgY2xlYXJBdXRoU3RhdGUoKTtcbiAgICAgIH1cblxuICAgICAgcmV0dXJuIGlzVmFsaWQ7XG4gICAgfVxuXG4gICAgcmV0dXJuIHRydWU7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gQXV0aCBzdGF0dXMgY2hlY2sgZXJyb3I6XCIsIGVycm9yKTtcbiAgICBhd2FpdCBjbGVhckF1dGhTdGF0ZSgpO1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gYXV0aGVudGljYXRlRXh0ZW5zaW9uKFxuICBzaG91bGRPcGVuU2V0dGluZ3M6IGJvb2xlYW4gPSBmYWxzZVxuKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEF1dGhlbnRpY2F0aW5nIGV4dGVuc2lvbi4uLlwiKTtcbiAgICBjb25zdCBzdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuXG4gICAgLy8gSWYgd2UgaGF2ZSBhIHRva2VuLCB2ZXJpZnkgaXRcbiAgICBpZiAoc3RhdGUudG9rZW4pIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBGb3VuZCBzdG9yZWQgdG9rZW4sIHZlcmlmeWluZy4uLlwiKTtcbiAgICAgIGNvbnN0IGlzVmFsaWQgPSBhd2FpdCB2ZXJpZnlUb2tlbihzdGF0ZS50b2tlbik7XG4gICAgICBpZiAoaXNWYWxpZCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBPbmx5IG9wZW4gc2V0dGluZ3MgcGFnZSBpZiBleHBsaWNpdGx5IHJlcXVlc3RlZFxuICAgIGlmIChzaG91bGRPcGVuU2V0dGluZ3MpIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBObyB2YWxpZCB0b2tlbiwgcmVkaXJlY3RpbmcgdG8gc2V0dGluZ3MgcGFnZVwiKTtcbiAgICAgIGNvbnN0IHNldHRpbmdzVXJsID0gYCR7Y29uZmlnLmJhc2VVcmx9L3NldHRpbmdzYDtcbiAgICAgIGF3YWl0IGNocm9tZS50YWJzLmNyZWF0ZSh7IHVybDogc2V0dGluZ3NVcmwgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBObyB2YWxpZCB0b2tlbiwgYnV0IHNraXBwaW5nIHJlZGlyZWN0XCIpO1xuICAgIH1cblxuICAgIC8vIENsZWFyIGF1dGggc3RhdGUgc2luY2Ugd2UgZG9uJ3QgaGF2ZSBhIHZhbGlkIHRva2VuXG4gICAgYXdhaXQgY2xlYXJBdXRoU3RhdGUoKTtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gQXV0aGVudGljYXRpb24gZXJyb3I6XCIsIGVycm9yKTtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEF1dGhTdGF0ZSgpOiBQcm9taXNlPEF1dGhTdGF0ZT4ge1xuICB0cnkge1xuICAgIGNvbnN0IHN0YXRlID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFtcbiAgICAgIFwiaXNBdXRoZW50aWNhdGVkXCIsXG4gICAgICBcInRva2VuXCIsXG4gICAgICBcInVzZXJFbWFpbFwiLFxuICAgICAgXCJoYXNBY2Nlc3NcIixcbiAgICBdKTtcblxuICAgIHJldHVybiB7XG4gICAgICBpc0F1dGhlbnRpY2F0ZWQ6ICEhc3RhdGUudG9rZW4sXG4gICAgICB0b2tlbjogc3RhdGUudG9rZW4gfHwgbnVsbCxcbiAgICAgIHVzZXJFbWFpbDogc3RhdGUudXNlckVtYWlsLFxuICAgICAgaGFzQWNjZXNzOiAhIXN0YXRlLmhhc0FjY2VzcyxcbiAgICB9O1xuICB9IGNhdGNoIChlcnJvcikge1xuICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIGdldHRpbmcgYXV0aCBzdGF0ZTpcIiwgZXJyb3IpO1xuICAgIHJldHVybiB7XG4gICAgICBpc0F1dGhlbnRpY2F0ZWQ6IGZhbHNlLFxuICAgICAgdG9rZW46IG51bGwsXG4gICAgICBoYXNBY2Nlc3M6IGZhbHNlLFxuICAgIH07XG4gIH1cbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGNsZWFyQXV0aFN0YXRlKCk6IFByb21pc2U8dm9pZD4ge1xuICB0cnkge1xuICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnJlbW92ZShbXG4gICAgICBcImlzQXV0aGVudGljYXRlZFwiLFxuICAgICAgXCJ0b2tlblwiLFxuICAgICAgXCJ1c2VyRW1haWxcIixcbiAgICAgIFwiaGFzQWNjZXNzXCIsXG4gICAgXSk7XG4gICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2Uoe1xuICAgICAgdHlwZTogXCJVUERBVEVfQVVUSF9TVEFUVVNcIixcbiAgICAgIGlzQXV0aGVudGljYXRlZDogZmFsc2UsXG4gICAgfSk7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3IgY2xlYXJpbmcgYXV0aCBzdGF0ZTpcIiwgZXJyb3IpO1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzZXRBdXRoVG9rZW4odG9rZW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAvLyBLZWVwaW5nIHRoaXMgZm9yIGJhY2t3YXJkIGNvbXBhdGliaWxpdHksIGJ1dCB1c2luZyB2ZXJpZnlUb2tlbiBpbnN0ZWFkXG4gIGF3YWl0IHZlcmlmeVRva2VuKHRva2VuKTtcbn1cbiIsIi8qISBAbGljZW5zZSBET01QdXJpZnkgMy4yLjUgfCAoYykgQ3VyZTUzIGFuZCBvdGhlciBjb250cmlidXRvcnMgfCBSZWxlYXNlZCB1bmRlciB0aGUgQXBhY2hlIGxpY2Vuc2UgMi4wIGFuZCBNb3ppbGxhIFB1YmxpYyBMaWNlbnNlIDIuMCB8IGdpdGh1Yi5jb20vY3VyZTUzL0RPTVB1cmlmeS9ibG9iLzMuMi41L0xJQ0VOU0UgKi9cblxuY29uc3Qge1xuICBlbnRyaWVzLFxuICBzZXRQcm90b3R5cGVPZixcbiAgaXNGcm96ZW4sXG4gIGdldFByb3RvdHlwZU9mLFxuICBnZXRPd25Qcm9wZXJ0eURlc2NyaXB0b3Jcbn0gPSBPYmplY3Q7XG5sZXQge1xuICBmcmVlemUsXG4gIHNlYWwsXG4gIGNyZWF0ZVxufSA9IE9iamVjdDsgLy8gZXNsaW50LWRpc2FibGUtbGluZSBpbXBvcnQvbm8tbXV0YWJsZS1leHBvcnRzXG5sZXQge1xuICBhcHBseSxcbiAgY29uc3RydWN0XG59ID0gdHlwZW9mIFJlZmxlY3QgIT09ICd1bmRlZmluZWQnICYmIFJlZmxlY3Q7XG5pZiAoIWZyZWV6ZSkge1xuICBmcmVlemUgPSBmdW5jdGlvbiBmcmVlemUoeCkge1xuICAgIHJldHVybiB4O1xuICB9O1xufVxuaWYgKCFzZWFsKSB7XG4gIHNlYWwgPSBmdW5jdGlvbiBzZWFsKHgpIHtcbiAgICByZXR1cm4geDtcbiAgfTtcbn1cbmlmICghYXBwbHkpIHtcbiAgYXBwbHkgPSBmdW5jdGlvbiBhcHBseShmdW4sIHRoaXNWYWx1ZSwgYXJncykge1xuICAgIHJldHVybiBmdW4uYXBwbHkodGhpc1ZhbHVlLCBhcmdzKTtcbiAgfTtcbn1cbmlmICghY29uc3RydWN0KSB7XG4gIGNvbnN0cnVjdCA9IGZ1bmN0aW9uIGNvbnN0cnVjdChGdW5jLCBhcmdzKSB7XG4gICAgcmV0dXJuIG5ldyBGdW5jKC4uLmFyZ3MpO1xuICB9O1xufVxuY29uc3QgYXJyYXlGb3JFYWNoID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUuZm9yRWFjaCk7XG5jb25zdCBhcnJheUxhc3RJbmRleE9mID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUubGFzdEluZGV4T2YpO1xuY29uc3QgYXJyYXlQb3AgPSB1bmFwcGx5KEFycmF5LnByb3RvdHlwZS5wb3ApO1xuY29uc3QgYXJyYXlQdXNoID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUucHVzaCk7XG5jb25zdCBhcnJheVNwbGljZSA9IHVuYXBwbHkoQXJyYXkucHJvdG90eXBlLnNwbGljZSk7XG5jb25zdCBzdHJpbmdUb0xvd2VyQ2FzZSA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS50b0xvd2VyQ2FzZSk7XG5jb25zdCBzdHJpbmdUb1N0cmluZyA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS50b1N0cmluZyk7XG5jb25zdCBzdHJpbmdNYXRjaCA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS5tYXRjaCk7XG5jb25zdCBzdHJpbmdSZXBsYWNlID0gdW5hcHBseShTdHJpbmcucHJvdG90eXBlLnJlcGxhY2UpO1xuY29uc3Qgc3RyaW5nSW5kZXhPZiA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS5pbmRleE9mKTtcbmNvbnN0IHN0cmluZ1RyaW0gPSB1bmFwcGx5KFN0cmluZy5wcm90b3R5cGUudHJpbSk7XG5jb25zdCBvYmplY3RIYXNPd25Qcm9wZXJ0eSA9IHVuYXBwbHkoT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eSk7XG5jb25zdCByZWdFeHBUZXN0ID0gdW5hcHBseShSZWdFeHAucHJvdG90eXBlLnRlc3QpO1xuY29uc3QgdHlwZUVycm9yQ3JlYXRlID0gdW5jb25zdHJ1Y3QoVHlwZUVycm9yKTtcbi8qKlxuICogQ3JlYXRlcyBhIG5ldyBmdW5jdGlvbiB0aGF0IGNhbGxzIHRoZSBnaXZlbiBmdW5jdGlvbiB3aXRoIGEgc3BlY2lmaWVkIHRoaXNBcmcgYW5kIGFyZ3VtZW50cy5cbiAqXG4gKiBAcGFyYW0gZnVuYyAtIFRoZSBmdW5jdGlvbiB0byBiZSB3cmFwcGVkIGFuZCBjYWxsZWQuXG4gKiBAcmV0dXJucyBBIG5ldyBmdW5jdGlvbiB0aGF0IGNhbGxzIHRoZSBnaXZlbiBmdW5jdGlvbiB3aXRoIGEgc3BlY2lmaWVkIHRoaXNBcmcgYW5kIGFyZ3VtZW50cy5cbiAqL1xuZnVuY3Rpb24gdW5hcHBseShmdW5jKSB7XG4gIHJldHVybiBmdW5jdGlvbiAodGhpc0FyZykge1xuICAgIGlmICh0aGlzQXJnIGluc3RhbmNlb2YgUmVnRXhwKSB7XG4gICAgICB0aGlzQXJnLmxhc3RJbmRleCA9IDA7XG4gICAgfVxuICAgIGZvciAodmFyIF9sZW4gPSBhcmd1bWVudHMubGVuZ3RoLCBhcmdzID0gbmV3IEFycmF5KF9sZW4gPiAxID8gX2xlbiAtIDEgOiAwKSwgX2tleSA9IDE7IF9rZXkgPCBfbGVuOyBfa2V5KyspIHtcbiAgICAgIGFyZ3NbX2tleSAtIDFdID0gYXJndW1lbnRzW19rZXldO1xuICAgIH1cbiAgICByZXR1cm4gYXBwbHkoZnVuYywgdGhpc0FyZywgYXJncyk7XG4gIH07XG59XG4vKipcbiAqIENyZWF0ZXMgYSBuZXcgZnVuY3Rpb24gdGhhdCBjb25zdHJ1Y3RzIGFuIGluc3RhbmNlIG9mIHRoZSBnaXZlbiBjb25zdHJ1Y3RvciBmdW5jdGlvbiB3aXRoIHRoZSBwcm92aWRlZCBhcmd1bWVudHMuXG4gKlxuICogQHBhcmFtIGZ1bmMgLSBUaGUgY29uc3RydWN0b3IgZnVuY3Rpb24gdG8gYmUgd3JhcHBlZCBhbmQgY2FsbGVkLlxuICogQHJldHVybnMgQSBuZXcgZnVuY3Rpb24gdGhhdCBjb25zdHJ1Y3RzIGFuIGluc3RhbmNlIG9mIHRoZSBnaXZlbiBjb25zdHJ1Y3RvciBmdW5jdGlvbiB3aXRoIHRoZSBwcm92aWRlZCBhcmd1bWVudHMuXG4gKi9cbmZ1bmN0aW9uIHVuY29uc3RydWN0KGZ1bmMpIHtcbiAgcmV0dXJuIGZ1bmN0aW9uICgpIHtcbiAgICBmb3IgKHZhciBfbGVuMiA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbjIpLCBfa2V5MiA9IDA7IF9rZXkyIDwgX2xlbjI7IF9rZXkyKyspIHtcbiAgICAgIGFyZ3NbX2tleTJdID0gYXJndW1lbnRzW19rZXkyXTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbnN0cnVjdChmdW5jLCBhcmdzKTtcbiAgfTtcbn1cbi8qKlxuICogQWRkIHByb3BlcnRpZXMgdG8gYSBsb29rdXAgdGFibGVcbiAqXG4gKiBAcGFyYW0gc2V0IC0gVGhlIHNldCB0byB3aGljaCBlbGVtZW50cyB3aWxsIGJlIGFkZGVkLlxuICogQHBhcmFtIGFycmF5IC0gVGhlIGFycmF5IGNvbnRhaW5pbmcgZWxlbWVudHMgdG8gYmUgYWRkZWQgdG8gdGhlIHNldC5cbiAqIEBwYXJhbSB0cmFuc2Zvcm1DYXNlRnVuYyAtIEFuIG9wdGlvbmFsIGZ1bmN0aW9uIHRvIHRyYW5zZm9ybSB0aGUgY2FzZSBvZiBlYWNoIGVsZW1lbnQgYmVmb3JlIGFkZGluZyB0byB0aGUgc2V0LlxuICogQHJldHVybnMgVGhlIG1vZGlmaWVkIHNldCB3aXRoIGFkZGVkIGVsZW1lbnRzLlxuICovXG5mdW5jdGlvbiBhZGRUb1NldChzZXQsIGFycmF5KSB7XG4gIGxldCB0cmFuc2Zvcm1DYXNlRnVuYyA9IGFyZ3VtZW50cy5sZW5ndGggPiAyICYmIGFyZ3VtZW50c1syXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzJdIDogc3RyaW5nVG9Mb3dlckNhc2U7XG4gIGlmIChzZXRQcm90b3R5cGVPZikge1xuICAgIC8vIE1ha2UgJ2luJyBhbmQgdHJ1dGh5IGNoZWNrcyBsaWtlIEJvb2xlYW4oc2V0LmNvbnN0cnVjdG9yKVxuICAgIC8vIGluZGVwZW5kZW50IG9mIGFueSBwcm9wZXJ0aWVzIGRlZmluZWQgb24gT2JqZWN0LnByb3RvdHlwZS5cbiAgICAvLyBQcmV2ZW50IHByb3RvdHlwZSBzZXR0ZXJzIGZyb20gaW50ZXJjZXB0aW5nIHNldCBhcyBhIHRoaXMgdmFsdWUuXG4gICAgc2V0UHJvdG90eXBlT2Yoc2V0LCBudWxsKTtcbiAgfVxuICBsZXQgbCA9IGFycmF5Lmxlbmd0aDtcbiAgd2hpbGUgKGwtLSkge1xuICAgIGxldCBlbGVtZW50ID0gYXJyYXlbbF07XG4gICAgaWYgKHR5cGVvZiBlbGVtZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgY29uc3QgbGNFbGVtZW50ID0gdHJhbnNmb3JtQ2FzZUZ1bmMoZWxlbWVudCk7XG4gICAgICBpZiAobGNFbGVtZW50ICE9PSBlbGVtZW50KSB7XG4gICAgICAgIC8vIENvbmZpZyBwcmVzZXRzIChlLmcuIHRhZ3MuanMsIGF0dHJzLmpzKSBhcmUgaW1tdXRhYmxlLlxuICAgICAgICBpZiAoIWlzRnJvemVuKGFycmF5KSkge1xuICAgICAgICAgIGFycmF5W2xdID0gbGNFbGVtZW50O1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQgPSBsY0VsZW1lbnQ7XG4gICAgICB9XG4gICAgfVxuICAgIHNldFtlbGVtZW50XSA9IHRydWU7XG4gIH1cbiAgcmV0dXJuIHNldDtcbn1cbi8qKlxuICogQ2xlYW4gdXAgYW4gYXJyYXkgdG8gaGFyZGVuIGFnYWluc3QgQ1NQUFxuICpcbiAqIEBwYXJhbSBhcnJheSAtIFRoZSBhcnJheSB0byBiZSBjbGVhbmVkLlxuICogQHJldHVybnMgVGhlIGNsZWFuZWQgdmVyc2lvbiBvZiB0aGUgYXJyYXlcbiAqL1xuZnVuY3Rpb24gY2xlYW5BcnJheShhcnJheSkge1xuICBmb3IgKGxldCBpbmRleCA9IDA7IGluZGV4IDwgYXJyYXkubGVuZ3RoOyBpbmRleCsrKSB7XG4gICAgY29uc3QgaXNQcm9wZXJ0eUV4aXN0ID0gb2JqZWN0SGFzT3duUHJvcGVydHkoYXJyYXksIGluZGV4KTtcbiAgICBpZiAoIWlzUHJvcGVydHlFeGlzdCkge1xuICAgICAgYXJyYXlbaW5kZXhdID0gbnVsbDtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGFycmF5O1xufVxuLyoqXG4gKiBTaGFsbG93IGNsb25lIGFuIG9iamVjdFxuICpcbiAqIEBwYXJhbSBvYmplY3QgLSBUaGUgb2JqZWN0IHRvIGJlIGNsb25lZC5cbiAqIEByZXR1cm5zIEEgbmV3IG9iamVjdCB0aGF0IGNvcGllcyB0aGUgb3JpZ2luYWwuXG4gKi9cbmZ1bmN0aW9uIGNsb25lKG9iamVjdCkge1xuICBjb25zdCBuZXdPYmplY3QgPSBjcmVhdGUobnVsbCk7XG4gIGZvciAoY29uc3QgW3Byb3BlcnR5LCB2YWx1ZV0gb2YgZW50cmllcyhvYmplY3QpKSB7XG4gICAgY29uc3QgaXNQcm9wZXJ0eUV4aXN0ID0gb2JqZWN0SGFzT3duUHJvcGVydHkob2JqZWN0LCBwcm9wZXJ0eSk7XG4gICAgaWYgKGlzUHJvcGVydHlFeGlzdCkge1xuICAgICAgaWYgKEFycmF5LmlzQXJyYXkodmFsdWUpKSB7XG4gICAgICAgIG5ld09iamVjdFtwcm9wZXJ0eV0gPSBjbGVhbkFycmF5KHZhbHVlKTtcbiAgICAgIH0gZWxzZSBpZiAodmFsdWUgJiYgdHlwZW9mIHZhbHVlID09PSAnb2JqZWN0JyAmJiB2YWx1ZS5jb25zdHJ1Y3RvciA9PT0gT2JqZWN0KSB7XG4gICAgICAgIG5ld09iamVjdFtwcm9wZXJ0eV0gPSBjbG9uZSh2YWx1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBuZXdPYmplY3RbcHJvcGVydHldID0gdmFsdWU7XG4gICAgICB9XG4gICAgfVxuICB9XG4gIHJldHVybiBuZXdPYmplY3Q7XG59XG4vKipcbiAqIFRoaXMgbWV0aG9kIGF1dG9tYXRpY2FsbHkgY2hlY2tzIGlmIHRoZSBwcm9wIGlzIGZ1bmN0aW9uIG9yIGdldHRlciBhbmQgYmVoYXZlcyBhY2NvcmRpbmdseS5cbiAqXG4gKiBAcGFyYW0gb2JqZWN0IC0gVGhlIG9iamVjdCB0byBsb29rIHVwIHRoZSBnZXR0ZXIgZnVuY3Rpb24gaW4gaXRzIHByb3RvdHlwZSBjaGFpbi5cbiAqIEBwYXJhbSBwcm9wIC0gVGhlIHByb3BlcnR5IG5hbWUgZm9yIHdoaWNoIHRvIGZpbmQgdGhlIGdldHRlciBmdW5jdGlvbi5cbiAqIEByZXR1cm5zIFRoZSBnZXR0ZXIgZnVuY3Rpb24gZm91bmQgaW4gdGhlIHByb3RvdHlwZSBjaGFpbiBvciBhIGZhbGxiYWNrIGZ1bmN0aW9uLlxuICovXG5mdW5jdGlvbiBsb29rdXBHZXR0ZXIob2JqZWN0LCBwcm9wKSB7XG4gIHdoaWxlIChvYmplY3QgIT09IG51bGwpIHtcbiAgICBjb25zdCBkZXNjID0gZ2V0T3duUHJvcGVydHlEZXNjcmlwdG9yKG9iamVjdCwgcHJvcCk7XG4gICAgaWYgKGRlc2MpIHtcbiAgICAgIGlmIChkZXNjLmdldCkge1xuICAgICAgICByZXR1cm4gdW5hcHBseShkZXNjLmdldCk7XG4gICAgICB9XG4gICAgICBpZiAodHlwZW9mIGRlc2MudmFsdWUgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgcmV0dXJuIHVuYXBwbHkoZGVzYy52YWx1ZSk7XG4gICAgICB9XG4gICAgfVxuICAgIG9iamVjdCA9IGdldFByb3RvdHlwZU9mKG9iamVjdCk7XG4gIH1cbiAgZnVuY3Rpb24gZmFsbGJhY2tWYWx1ZSgpIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICByZXR1cm4gZmFsbGJhY2tWYWx1ZTtcbn1cblxuY29uc3QgaHRtbCQxID0gZnJlZXplKFsnYScsICdhYmJyJywgJ2Fjcm9ueW0nLCAnYWRkcmVzcycsICdhcmVhJywgJ2FydGljbGUnLCAnYXNpZGUnLCAnYXVkaW8nLCAnYicsICdiZGknLCAnYmRvJywgJ2JpZycsICdibGluaycsICdibG9ja3F1b3RlJywgJ2JvZHknLCAnYnInLCAnYnV0dG9uJywgJ2NhbnZhcycsICdjYXB0aW9uJywgJ2NlbnRlcicsICdjaXRlJywgJ2NvZGUnLCAnY29sJywgJ2NvbGdyb3VwJywgJ2NvbnRlbnQnLCAnZGF0YScsICdkYXRhbGlzdCcsICdkZCcsICdkZWNvcmF0b3InLCAnZGVsJywgJ2RldGFpbHMnLCAnZGZuJywgJ2RpYWxvZycsICdkaXInLCAnZGl2JywgJ2RsJywgJ2R0JywgJ2VsZW1lbnQnLCAnZW0nLCAnZmllbGRzZXQnLCAnZmlnY2FwdGlvbicsICdmaWd1cmUnLCAnZm9udCcsICdmb290ZXInLCAnZm9ybScsICdoMScsICdoMicsICdoMycsICdoNCcsICdoNScsICdoNicsICdoZWFkJywgJ2hlYWRlcicsICdoZ3JvdXAnLCAnaHInLCAnaHRtbCcsICdpJywgJ2ltZycsICdpbnB1dCcsICdpbnMnLCAna2JkJywgJ2xhYmVsJywgJ2xlZ2VuZCcsICdsaScsICdtYWluJywgJ21hcCcsICdtYXJrJywgJ21hcnF1ZWUnLCAnbWVudScsICdtZW51aXRlbScsICdtZXRlcicsICduYXYnLCAnbm9icicsICdvbCcsICdvcHRncm91cCcsICdvcHRpb24nLCAnb3V0cHV0JywgJ3AnLCAncGljdHVyZScsICdwcmUnLCAncHJvZ3Jlc3MnLCAncScsICdycCcsICdydCcsICdydWJ5JywgJ3MnLCAnc2FtcCcsICdzZWN0aW9uJywgJ3NlbGVjdCcsICdzaGFkb3cnLCAnc21hbGwnLCAnc291cmNlJywgJ3NwYWNlcicsICdzcGFuJywgJ3N0cmlrZScsICdzdHJvbmcnLCAnc3R5bGUnLCAnc3ViJywgJ3N1bW1hcnknLCAnc3VwJywgJ3RhYmxlJywgJ3Rib2R5JywgJ3RkJywgJ3RlbXBsYXRlJywgJ3RleHRhcmVhJywgJ3Rmb290JywgJ3RoJywgJ3RoZWFkJywgJ3RpbWUnLCAndHInLCAndHJhY2snLCAndHQnLCAndScsICd1bCcsICd2YXInLCAndmlkZW8nLCAnd2JyJ10pO1xuY29uc3Qgc3ZnJDEgPSBmcmVlemUoWydzdmcnLCAnYScsICdhbHRnbHlwaCcsICdhbHRnbHlwaGRlZicsICdhbHRnbHlwaGl0ZW0nLCAnYW5pbWF0ZWNvbG9yJywgJ2FuaW1hdGVtb3Rpb24nLCAnYW5pbWF0ZXRyYW5zZm9ybScsICdjaXJjbGUnLCAnY2xpcHBhdGgnLCAnZGVmcycsICdkZXNjJywgJ2VsbGlwc2UnLCAnZmlsdGVyJywgJ2ZvbnQnLCAnZycsICdnbHlwaCcsICdnbHlwaHJlZicsICdoa2VybicsICdpbWFnZScsICdsaW5lJywgJ2xpbmVhcmdyYWRpZW50JywgJ21hcmtlcicsICdtYXNrJywgJ21ldGFkYXRhJywgJ21wYXRoJywgJ3BhdGgnLCAncGF0dGVybicsICdwb2x5Z29uJywgJ3BvbHlsaW5lJywgJ3JhZGlhbGdyYWRpZW50JywgJ3JlY3QnLCAnc3RvcCcsICdzdHlsZScsICdzd2l0Y2gnLCAnc3ltYm9sJywgJ3RleHQnLCAndGV4dHBhdGgnLCAndGl0bGUnLCAndHJlZicsICd0c3BhbicsICd2aWV3JywgJ3ZrZXJuJ10pO1xuY29uc3Qgc3ZnRmlsdGVycyA9IGZyZWV6ZShbJ2ZlQmxlbmQnLCAnZmVDb2xvck1hdHJpeCcsICdmZUNvbXBvbmVudFRyYW5zZmVyJywgJ2ZlQ29tcG9zaXRlJywgJ2ZlQ29udm9sdmVNYXRyaXgnLCAnZmVEaWZmdXNlTGlnaHRpbmcnLCAnZmVEaXNwbGFjZW1lbnRNYXAnLCAnZmVEaXN0YW50TGlnaHQnLCAnZmVEcm9wU2hhZG93JywgJ2ZlRmxvb2QnLCAnZmVGdW5jQScsICdmZUZ1bmNCJywgJ2ZlRnVuY0cnLCAnZmVGdW5jUicsICdmZUdhdXNzaWFuQmx1cicsICdmZUltYWdlJywgJ2ZlTWVyZ2UnLCAnZmVNZXJnZU5vZGUnLCAnZmVNb3JwaG9sb2d5JywgJ2ZlT2Zmc2V0JywgJ2ZlUG9pbnRMaWdodCcsICdmZVNwZWN1bGFyTGlnaHRpbmcnLCAnZmVTcG90TGlnaHQnLCAnZmVUaWxlJywgJ2ZlVHVyYnVsZW5jZSddKTtcbi8vIExpc3Qgb2YgU1ZHIGVsZW1lbnRzIHRoYXQgYXJlIGRpc2FsbG93ZWQgYnkgZGVmYXVsdC5cbi8vIFdlIHN0aWxsIG5lZWQgdG8ga25vdyB0aGVtIHNvIHRoYXQgd2UgY2FuIGRvIG5hbWVzcGFjZVxuLy8gY2hlY2tzIHByb3Blcmx5IGluIGNhc2Ugb25lIHdhbnRzIHRvIGFkZCB0aGVtIHRvXG4vLyBhbGxvdy1saXN0LlxuY29uc3Qgc3ZnRGlzYWxsb3dlZCA9IGZyZWV6ZShbJ2FuaW1hdGUnLCAnY29sb3ItcHJvZmlsZScsICdjdXJzb3InLCAnZGlzY2FyZCcsICdmb250LWZhY2UnLCAnZm9udC1mYWNlLWZvcm1hdCcsICdmb250LWZhY2UtbmFtZScsICdmb250LWZhY2Utc3JjJywgJ2ZvbnQtZmFjZS11cmknLCAnZm9yZWlnbm9iamVjdCcsICdoYXRjaCcsICdoYXRjaHBhdGgnLCAnbWVzaCcsICdtZXNoZ3JhZGllbnQnLCAnbWVzaHBhdGNoJywgJ21lc2hyb3cnLCAnbWlzc2luZy1nbHlwaCcsICdzY3JpcHQnLCAnc2V0JywgJ3NvbGlkY29sb3InLCAndW5rbm93bicsICd1c2UnXSk7XG5jb25zdCBtYXRoTWwkMSA9IGZyZWV6ZShbJ21hdGgnLCAnbWVuY2xvc2UnLCAnbWVycm9yJywgJ21mZW5jZWQnLCAnbWZyYWMnLCAnbWdseXBoJywgJ21pJywgJ21sYWJlbGVkdHInLCAnbW11bHRpc2NyaXB0cycsICdtbicsICdtbycsICdtb3ZlcicsICdtcGFkZGVkJywgJ21waGFudG9tJywgJ21yb290JywgJ21yb3cnLCAnbXMnLCAnbXNwYWNlJywgJ21zcXJ0JywgJ21zdHlsZScsICdtc3ViJywgJ21zdXAnLCAnbXN1YnN1cCcsICdtdGFibGUnLCAnbXRkJywgJ210ZXh0JywgJ210cicsICdtdW5kZXInLCAnbXVuZGVyb3ZlcicsICdtcHJlc2NyaXB0cyddKTtcbi8vIFNpbWlsYXJseSB0byBTVkcsIHdlIHdhbnQgdG8ga25vdyBhbGwgTWF0aE1MIGVsZW1lbnRzLFxuLy8gZXZlbiB0aG9zZSB0aGF0IHdlIGRpc2FsbG93IGJ5IGRlZmF1bHQuXG5jb25zdCBtYXRoTWxEaXNhbGxvd2VkID0gZnJlZXplKFsnbWFjdGlvbicsICdtYWxpZ25ncm91cCcsICdtYWxpZ25tYXJrJywgJ21sb25nZGl2JywgJ21zY2FycmllcycsICdtc2NhcnJ5JywgJ21zZ3JvdXAnLCAnbXN0YWNrJywgJ21zbGluZScsICdtc3JvdycsICdzZW1hbnRpY3MnLCAnYW5ub3RhdGlvbicsICdhbm5vdGF0aW9uLXhtbCcsICdtcHJlc2NyaXB0cycsICdub25lJ10pO1xuY29uc3QgdGV4dCA9IGZyZWV6ZShbJyN0ZXh0J10pO1xuXG5jb25zdCBodG1sID0gZnJlZXplKFsnYWNjZXB0JywgJ2FjdGlvbicsICdhbGlnbicsICdhbHQnLCAnYXV0b2NhcGl0YWxpemUnLCAnYXV0b2NvbXBsZXRlJywgJ2F1dG9waWN0dXJlaW5waWN0dXJlJywgJ2F1dG9wbGF5JywgJ2JhY2tncm91bmQnLCAnYmdjb2xvcicsICdib3JkZXInLCAnY2FwdHVyZScsICdjZWxscGFkZGluZycsICdjZWxsc3BhY2luZycsICdjaGVja2VkJywgJ2NpdGUnLCAnY2xhc3MnLCAnY2xlYXInLCAnY29sb3InLCAnY29scycsICdjb2xzcGFuJywgJ2NvbnRyb2xzJywgJ2NvbnRyb2xzbGlzdCcsICdjb29yZHMnLCAnY3Jvc3NvcmlnaW4nLCAnZGF0ZXRpbWUnLCAnZGVjb2RpbmcnLCAnZGVmYXVsdCcsICdkaXInLCAnZGlzYWJsZWQnLCAnZGlzYWJsZXBpY3R1cmVpbnBpY3R1cmUnLCAnZGlzYWJsZXJlbW90ZXBsYXliYWNrJywgJ2Rvd25sb2FkJywgJ2RyYWdnYWJsZScsICdlbmN0eXBlJywgJ2VudGVya2V5aGludCcsICdmYWNlJywgJ2ZvcicsICdoZWFkZXJzJywgJ2hlaWdodCcsICdoaWRkZW4nLCAnaGlnaCcsICdocmVmJywgJ2hyZWZsYW5nJywgJ2lkJywgJ2lucHV0bW9kZScsICdpbnRlZ3JpdHknLCAnaXNtYXAnLCAna2luZCcsICdsYWJlbCcsICdsYW5nJywgJ2xpc3QnLCAnbG9hZGluZycsICdsb29wJywgJ2xvdycsICdtYXgnLCAnbWF4bGVuZ3RoJywgJ21lZGlhJywgJ21ldGhvZCcsICdtaW4nLCAnbWlubGVuZ3RoJywgJ211bHRpcGxlJywgJ211dGVkJywgJ25hbWUnLCAnbm9uY2UnLCAnbm9zaGFkZScsICdub3ZhbGlkYXRlJywgJ25vd3JhcCcsICdvcGVuJywgJ29wdGltdW0nLCAncGF0dGVybicsICdwbGFjZWhvbGRlcicsICdwbGF5c2lubGluZScsICdwb3BvdmVyJywgJ3BvcG92ZXJ0YXJnZXQnLCAncG9wb3ZlcnRhcmdldGFjdGlvbicsICdwb3N0ZXInLCAncHJlbG9hZCcsICdwdWJkYXRlJywgJ3JhZGlvZ3JvdXAnLCAncmVhZG9ubHknLCAncmVsJywgJ3JlcXVpcmVkJywgJ3JldicsICdyZXZlcnNlZCcsICdyb2xlJywgJ3Jvd3MnLCAncm93c3BhbicsICdzcGVsbGNoZWNrJywgJ3Njb3BlJywgJ3NlbGVjdGVkJywgJ3NoYXBlJywgJ3NpemUnLCAnc2l6ZXMnLCAnc3BhbicsICdzcmNsYW5nJywgJ3N0YXJ0JywgJ3NyYycsICdzcmNzZXQnLCAnc3RlcCcsICdzdHlsZScsICdzdW1tYXJ5JywgJ3RhYmluZGV4JywgJ3RpdGxlJywgJ3RyYW5zbGF0ZScsICd0eXBlJywgJ3VzZW1hcCcsICd2YWxpZ24nLCAndmFsdWUnLCAnd2lkdGgnLCAnd3JhcCcsICd4bWxucycsICdzbG90J10pO1xuY29uc3Qgc3ZnID0gZnJlZXplKFsnYWNjZW50LWhlaWdodCcsICdhY2N1bXVsYXRlJywgJ2FkZGl0aXZlJywgJ2FsaWdubWVudC1iYXNlbGluZScsICdhbXBsaXR1ZGUnLCAnYXNjZW50JywgJ2F0dHJpYnV0ZW5hbWUnLCAnYXR0cmlidXRldHlwZScsICdhemltdXRoJywgJ2Jhc2VmcmVxdWVuY3knLCAnYmFzZWxpbmUtc2hpZnQnLCAnYmVnaW4nLCAnYmlhcycsICdieScsICdjbGFzcycsICdjbGlwJywgJ2NsaXBwYXRodW5pdHMnLCAnY2xpcC1wYXRoJywgJ2NsaXAtcnVsZScsICdjb2xvcicsICdjb2xvci1pbnRlcnBvbGF0aW9uJywgJ2NvbG9yLWludGVycG9sYXRpb24tZmlsdGVycycsICdjb2xvci1wcm9maWxlJywgJ2NvbG9yLXJlbmRlcmluZycsICdjeCcsICdjeScsICdkJywgJ2R4JywgJ2R5JywgJ2RpZmZ1c2Vjb25zdGFudCcsICdkaXJlY3Rpb24nLCAnZGlzcGxheScsICdkaXZpc29yJywgJ2R1cicsICdlZGdlbW9kZScsICdlbGV2YXRpb24nLCAnZW5kJywgJ2V4cG9uZW50JywgJ2ZpbGwnLCAnZmlsbC1vcGFjaXR5JywgJ2ZpbGwtcnVsZScsICdmaWx0ZXInLCAnZmlsdGVydW5pdHMnLCAnZmxvb2QtY29sb3InLCAnZmxvb2Qtb3BhY2l0eScsICdmb250LWZhbWlseScsICdmb250LXNpemUnLCAnZm9udC1zaXplLWFkanVzdCcsICdmb250LXN0cmV0Y2gnLCAnZm9udC1zdHlsZScsICdmb250LXZhcmlhbnQnLCAnZm9udC13ZWlnaHQnLCAnZngnLCAnZnknLCAnZzEnLCAnZzInLCAnZ2x5cGgtbmFtZScsICdnbHlwaHJlZicsICdncmFkaWVudHVuaXRzJywgJ2dyYWRpZW50dHJhbnNmb3JtJywgJ2hlaWdodCcsICdocmVmJywgJ2lkJywgJ2ltYWdlLXJlbmRlcmluZycsICdpbicsICdpbjInLCAnaW50ZXJjZXB0JywgJ2snLCAnazEnLCAnazInLCAnazMnLCAnazQnLCAna2VybmluZycsICdrZXlwb2ludHMnLCAna2V5c3BsaW5lcycsICdrZXl0aW1lcycsICdsYW5nJywgJ2xlbmd0aGFkanVzdCcsICdsZXR0ZXItc3BhY2luZycsICdrZXJuZWxtYXRyaXgnLCAna2VybmVsdW5pdGxlbmd0aCcsICdsaWdodGluZy1jb2xvcicsICdsb2NhbCcsICdtYXJrZXItZW5kJywgJ21hcmtlci1taWQnLCAnbWFya2VyLXN0YXJ0JywgJ21hcmtlcmhlaWdodCcsICdtYXJrZXJ1bml0cycsICdtYXJrZXJ3aWR0aCcsICdtYXNrY29udGVudHVuaXRzJywgJ21hc2t1bml0cycsICdtYXgnLCAnbWFzaycsICdtZWRpYScsICdtZXRob2QnLCAnbW9kZScsICdtaW4nLCAnbmFtZScsICdudW1vY3RhdmVzJywgJ29mZnNldCcsICdvcGVyYXRvcicsICdvcGFjaXR5JywgJ29yZGVyJywgJ29yaWVudCcsICdvcmllbnRhdGlvbicsICdvcmlnaW4nLCAnb3ZlcmZsb3cnLCAncGFpbnQtb3JkZXInLCAncGF0aCcsICdwYXRobGVuZ3RoJywgJ3BhdHRlcm5jb250ZW50dW5pdHMnLCAncGF0dGVybnRyYW5zZm9ybScsICdwYXR0ZXJudW5pdHMnLCAncG9pbnRzJywgJ3ByZXNlcnZlYWxwaGEnLCAncHJlc2VydmVhc3BlY3RyYXRpbycsICdwcmltaXRpdmV1bml0cycsICdyJywgJ3J4JywgJ3J5JywgJ3JhZGl1cycsICdyZWZ4JywgJ3JlZnknLCAncmVwZWF0Y291bnQnLCAncmVwZWF0ZHVyJywgJ3Jlc3RhcnQnLCAncmVzdWx0JywgJ3JvdGF0ZScsICdzY2FsZScsICdzZWVkJywgJ3NoYXBlLXJlbmRlcmluZycsICdzbG9wZScsICdzcGVjdWxhcmNvbnN0YW50JywgJ3NwZWN1bGFyZXhwb25lbnQnLCAnc3ByZWFkbWV0aG9kJywgJ3N0YXJ0b2Zmc2V0JywgJ3N0ZGRldmlhdGlvbicsICdzdGl0Y2h0aWxlcycsICdzdG9wLWNvbG9yJywgJ3N0b3Atb3BhY2l0eScsICdzdHJva2UtZGFzaGFycmF5JywgJ3N0cm9rZS1kYXNob2Zmc2V0JywgJ3N0cm9rZS1saW5lY2FwJywgJ3N0cm9rZS1saW5lam9pbicsICdzdHJva2UtbWl0ZXJsaW1pdCcsICdzdHJva2Utb3BhY2l0eScsICdzdHJva2UnLCAnc3Ryb2tlLXdpZHRoJywgJ3N0eWxlJywgJ3N1cmZhY2VzY2FsZScsICdzeXN0ZW1sYW5ndWFnZScsICd0YWJpbmRleCcsICd0YWJsZXZhbHVlcycsICd0YXJnZXR4JywgJ3RhcmdldHknLCAndHJhbnNmb3JtJywgJ3RyYW5zZm9ybS1vcmlnaW4nLCAndGV4dC1hbmNob3InLCAndGV4dC1kZWNvcmF0aW9uJywgJ3RleHQtcmVuZGVyaW5nJywgJ3RleHRsZW5ndGgnLCAndHlwZScsICd1MScsICd1MicsICd1bmljb2RlJywgJ3ZhbHVlcycsICd2aWV3Ym94JywgJ3Zpc2liaWxpdHknLCAndmVyc2lvbicsICd2ZXJ0LWFkdi15JywgJ3ZlcnQtb3JpZ2luLXgnLCAndmVydC1vcmlnaW4teScsICd3aWR0aCcsICd3b3JkLXNwYWNpbmcnLCAnd3JhcCcsICd3cml0aW5nLW1vZGUnLCAneGNoYW5uZWxzZWxlY3RvcicsICd5Y2hhbm5lbHNlbGVjdG9yJywgJ3gnLCAneDEnLCAneDInLCAneG1sbnMnLCAneScsICd5MScsICd5MicsICd6JywgJ3pvb21hbmRwYW4nXSk7XG5jb25zdCBtYXRoTWwgPSBmcmVlemUoWydhY2NlbnQnLCAnYWNjZW50dW5kZXInLCAnYWxpZ24nLCAnYmV2ZWxsZWQnLCAnY2xvc2UnLCAnY29sdW1uc2FsaWduJywgJ2NvbHVtbmxpbmVzJywgJ2NvbHVtbnNwYW4nLCAnZGVub21hbGlnbicsICdkZXB0aCcsICdkaXInLCAnZGlzcGxheScsICdkaXNwbGF5c3R5bGUnLCAnZW5jb2RpbmcnLCAnZmVuY2UnLCAnZnJhbWUnLCAnaGVpZ2h0JywgJ2hyZWYnLCAnaWQnLCAnbGFyZ2VvcCcsICdsZW5ndGgnLCAnbGluZXRoaWNrbmVzcycsICdsc3BhY2UnLCAnbHF1b3RlJywgJ21hdGhiYWNrZ3JvdW5kJywgJ21hdGhjb2xvcicsICdtYXRoc2l6ZScsICdtYXRodmFyaWFudCcsICdtYXhzaXplJywgJ21pbnNpemUnLCAnbW92YWJsZWxpbWl0cycsICdub3RhdGlvbicsICdudW1hbGlnbicsICdvcGVuJywgJ3Jvd2FsaWduJywgJ3Jvd2xpbmVzJywgJ3Jvd3NwYWNpbmcnLCAncm93c3BhbicsICdyc3BhY2UnLCAncnF1b3RlJywgJ3NjcmlwdGxldmVsJywgJ3NjcmlwdG1pbnNpemUnLCAnc2NyaXB0c2l6ZW11bHRpcGxpZXInLCAnc2VsZWN0aW9uJywgJ3NlcGFyYXRvcicsICdzZXBhcmF0b3JzJywgJ3N0cmV0Y2h5JywgJ3N1YnNjcmlwdHNoaWZ0JywgJ3N1cHNjcmlwdHNoaWZ0JywgJ3N5bW1ldHJpYycsICd2b2Zmc2V0JywgJ3dpZHRoJywgJ3htbG5zJ10pO1xuY29uc3QgeG1sID0gZnJlZXplKFsneGxpbms6aHJlZicsICd4bWw6aWQnLCAneGxpbms6dGl0bGUnLCAneG1sOnNwYWNlJywgJ3htbG5zOnhsaW5rJ10pO1xuXG4vLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9iZXR0ZXItcmVnZXhcbmNvbnN0IE1VU1RBQ0hFX0VYUFIgPSBzZWFsKC9cXHtcXHtbXFx3XFxXXSp8W1xcd1xcV10qXFx9XFx9L2dtKTsgLy8gU3BlY2lmeSB0ZW1wbGF0ZSBkZXRlY3Rpb24gcmVnZXggZm9yIFNBRkVfRk9SX1RFTVBMQVRFUyBtb2RlXG5jb25zdCBFUkJfRVhQUiA9IHNlYWwoLzwlW1xcd1xcV10qfFtcXHdcXFddKiU+L2dtKTtcbmNvbnN0IFRNUExJVF9FWFBSID0gc2VhbCgvXFwkXFx7W1xcd1xcV10qL2dtKTsgLy8gZXNsaW50LWRpc2FibGUtbGluZSB1bmljb3JuL2JldHRlci1yZWdleFxuY29uc3QgREFUQV9BVFRSID0gc2VhbCgvXmRhdGEtW1xcLVxcdy5cXHUwMEI3LVxcdUZGRkZdKyQvKTsgLy8gZXNsaW50LWRpc2FibGUtbGluZSBuby11c2VsZXNzLWVzY2FwZVxuY29uc3QgQVJJQV9BVFRSID0gc2VhbCgvXmFyaWEtW1xcLVxcd10rJC8pOyAvLyBlc2xpbnQtZGlzYWJsZS1saW5lIG5vLXVzZWxlc3MtZXNjYXBlXG5jb25zdCBJU19BTExPV0VEX1VSSSA9IHNlYWwoL14oPzooPzooPzpmfGh0KXRwcz98bWFpbHRvfHRlbHxjYWxsdG98c21zfGNpZHx4bXBwKTp8W15hLXpdfFthLXorLlxcLV0rKD86W15hLXorLlxcLTpdfCQpKS9pIC8vIGVzbGludC1kaXNhYmxlLWxpbmUgbm8tdXNlbGVzcy1lc2NhcGVcbik7XG5jb25zdCBJU19TQ1JJUFRfT1JfREFUQSA9IHNlYWwoL14oPzpcXHcrc2NyaXB0fGRhdGEpOi9pKTtcbmNvbnN0IEFUVFJfV0hJVEVTUEFDRSA9IHNlYWwoL1tcXHUwMDAwLVxcdTAwMjBcXHUwMEEwXFx1MTY4MFxcdTE4MEVcXHUyMDAwLVxcdTIwMjlcXHUyMDVGXFx1MzAwMF0vZyAvLyBlc2xpbnQtZGlzYWJsZS1saW5lIG5vLWNvbnRyb2wtcmVnZXhcbik7XG5jb25zdCBET0NUWVBFX05BTUUgPSBzZWFsKC9eaHRtbCQvaSk7XG5jb25zdCBDVVNUT01fRUxFTUVOVCA9IHNlYWwoL15bYS16XVsuXFx3XSooLVsuXFx3XSspKyQvaSk7XG5cbnZhciBFWFBSRVNTSU9OUyA9IC8qI19fUFVSRV9fKi9PYmplY3QuZnJlZXplKHtcbiAgX19wcm90b19fOiBudWxsLFxuICBBUklBX0FUVFI6IEFSSUFfQVRUUixcbiAgQVRUUl9XSElURVNQQUNFOiBBVFRSX1dISVRFU1BBQ0UsXG4gIENVU1RPTV9FTEVNRU5UOiBDVVNUT01fRUxFTUVOVCxcbiAgREFUQV9BVFRSOiBEQVRBX0FUVFIsXG4gIERPQ1RZUEVfTkFNRTogRE9DVFlQRV9OQU1FLFxuICBFUkJfRVhQUjogRVJCX0VYUFIsXG4gIElTX0FMTE9XRURfVVJJOiBJU19BTExPV0VEX1VSSSxcbiAgSVNfU0NSSVBUX09SX0RBVEE6IElTX1NDUklQVF9PUl9EQVRBLFxuICBNVVNUQUNIRV9FWFBSOiBNVVNUQUNIRV9FWFBSLFxuICBUTVBMSVRfRVhQUjogVE1QTElUX0VYUFJcbn0pO1xuXG4vKiBlc2xpbnQtZGlzYWJsZSBAdHlwZXNjcmlwdC1lc2xpbnQvaW5kZW50ICovXG4vLyBodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy9lbi1VUy9kb2NzL1dlYi9BUEkvTm9kZS9ub2RlVHlwZVxuY29uc3QgTk9ERV9UWVBFID0ge1xuICBlbGVtZW50OiAxLFxuICBhdHRyaWJ1dGU6IDIsXG4gIHRleHQ6IDMsXG4gIGNkYXRhU2VjdGlvbjogNCxcbiAgZW50aXR5UmVmZXJlbmNlOiA1LFxuICAvLyBEZXByZWNhdGVkXG4gIGVudGl0eU5vZGU6IDYsXG4gIC8vIERlcHJlY2F0ZWRcbiAgcHJvZ3Jlc3NpbmdJbnN0cnVjdGlvbjogNyxcbiAgY29tbWVudDogOCxcbiAgZG9jdW1lbnQ6IDksXG4gIGRvY3VtZW50VHlwZTogMTAsXG4gIGRvY3VtZW50RnJhZ21lbnQ6IDExLFxuICBub3RhdGlvbjogMTIgLy8gRGVwcmVjYXRlZFxufTtcbmNvbnN0IGdldEdsb2JhbCA9IGZ1bmN0aW9uIGdldEdsb2JhbCgpIHtcbiAgcmV0dXJuIHR5cGVvZiB3aW5kb3cgPT09ICd1bmRlZmluZWQnID8gbnVsbCA6IHdpbmRvdztcbn07XG4vKipcbiAqIENyZWF0ZXMgYSBuby1vcCBwb2xpY3kgZm9yIGludGVybmFsIHVzZSBvbmx5LlxuICogRG9uJ3QgZXhwb3J0IHRoaXMgZnVuY3Rpb24gb3V0c2lkZSB0aGlzIG1vZHVsZSFcbiAqIEBwYXJhbSB0cnVzdGVkVHlwZXMgVGhlIHBvbGljeSBmYWN0b3J5LlxuICogQHBhcmFtIHB1cmlmeUhvc3RFbGVtZW50IFRoZSBTY3JpcHQgZWxlbWVudCB1c2VkIHRvIGxvYWQgRE9NUHVyaWZ5ICh0byBkZXRlcm1pbmUgcG9saWN5IG5hbWUgc3VmZml4KS5cbiAqIEByZXR1cm4gVGhlIHBvbGljeSBjcmVhdGVkIChvciBudWxsLCBpZiBUcnVzdGVkIFR5cGVzXG4gKiBhcmUgbm90IHN1cHBvcnRlZCBvciBjcmVhdGluZyB0aGUgcG9saWN5IGZhaWxlZCkuXG4gKi9cbmNvbnN0IF9jcmVhdGVUcnVzdGVkVHlwZXNQb2xpY3kgPSBmdW5jdGlvbiBfY3JlYXRlVHJ1c3RlZFR5cGVzUG9saWN5KHRydXN0ZWRUeXBlcywgcHVyaWZ5SG9zdEVsZW1lbnQpIHtcbiAgaWYgKHR5cGVvZiB0cnVzdGVkVHlwZXMgIT09ICdvYmplY3QnIHx8IHR5cGVvZiB0cnVzdGVkVHlwZXMuY3JlYXRlUG9saWN5ICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgLy8gQWxsb3cgdGhlIGNhbGxlcnMgdG8gY29udHJvbCB0aGUgdW5pcXVlIHBvbGljeSBuYW1lXG4gIC8vIGJ5IGFkZGluZyBhIGRhdGEtdHQtcG9saWN5LXN1ZmZpeCB0byB0aGUgc2NyaXB0IGVsZW1lbnQgd2l0aCB0aGUgRE9NUHVyaWZ5LlxuICAvLyBQb2xpY3kgY3JlYXRpb24gd2l0aCBkdXBsaWNhdGUgbmFtZXMgdGhyb3dzIGluIFRydXN0ZWQgVHlwZXMuXG4gIGxldCBzdWZmaXggPSBudWxsO1xuICBjb25zdCBBVFRSX05BTUUgPSAnZGF0YS10dC1wb2xpY3ktc3VmZml4JztcbiAgaWYgKHB1cmlmeUhvc3RFbGVtZW50ICYmIHB1cmlmeUhvc3RFbGVtZW50Lmhhc0F0dHJpYnV0ZShBVFRSX05BTUUpKSB7XG4gICAgc3VmZml4ID0gcHVyaWZ5SG9zdEVsZW1lbnQuZ2V0QXR0cmlidXRlKEFUVFJfTkFNRSk7XG4gIH1cbiAgY29uc3QgcG9saWN5TmFtZSA9ICdkb21wdXJpZnknICsgKHN1ZmZpeCA/ICcjJyArIHN1ZmZpeCA6ICcnKTtcbiAgdHJ5IHtcbiAgICByZXR1cm4gdHJ1c3RlZFR5cGVzLmNyZWF0ZVBvbGljeShwb2xpY3lOYW1lLCB7XG4gICAgICBjcmVhdGVIVE1MKGh0bWwpIHtcbiAgICAgICAgcmV0dXJuIGh0bWw7XG4gICAgICB9LFxuICAgICAgY3JlYXRlU2NyaXB0VVJMKHNjcmlwdFVybCkge1xuICAgICAgICByZXR1cm4gc2NyaXB0VXJsO1xuICAgICAgfVxuICAgIH0pO1xuICB9IGNhdGNoIChfKSB7XG4gICAgLy8gUG9saWN5IGNyZWF0aW9uIGZhaWxlZCAobW9zdCBsaWtlbHkgYW5vdGhlciBET01QdXJpZnkgc2NyaXB0IGhhc1xuICAgIC8vIGFscmVhZHkgcnVuKS4gU2tpcCBjcmVhdGluZyB0aGUgcG9saWN5LCBhcyB0aGlzIHdpbGwgb25seSBjYXVzZSBlcnJvcnNcbiAgICAvLyBpZiBUVCBhcmUgZW5mb3JjZWQuXG4gICAgY29uc29sZS53YXJuKCdUcnVzdGVkVHlwZXMgcG9saWN5ICcgKyBwb2xpY3lOYW1lICsgJyBjb3VsZCBub3QgYmUgY3JlYXRlZC4nKTtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufTtcbmNvbnN0IF9jcmVhdGVIb29rc01hcCA9IGZ1bmN0aW9uIF9jcmVhdGVIb29rc01hcCgpIHtcbiAgcmV0dXJuIHtcbiAgICBhZnRlclNhbml0aXplQXR0cmlidXRlczogW10sXG4gICAgYWZ0ZXJTYW5pdGl6ZUVsZW1lbnRzOiBbXSxcbiAgICBhZnRlclNhbml0aXplU2hhZG93RE9NOiBbXSxcbiAgICBiZWZvcmVTYW5pdGl6ZUF0dHJpYnV0ZXM6IFtdLFxuICAgIGJlZm9yZVNhbml0aXplRWxlbWVudHM6IFtdLFxuICAgIGJlZm9yZVNhbml0aXplU2hhZG93RE9NOiBbXSxcbiAgICB1cG9uU2FuaXRpemVBdHRyaWJ1dGU6IFtdLFxuICAgIHVwb25TYW5pdGl6ZUVsZW1lbnQ6IFtdLFxuICAgIHVwb25TYW5pdGl6ZVNoYWRvd05vZGU6IFtdXG4gIH07XG59O1xuZnVuY3Rpb24gY3JlYXRlRE9NUHVyaWZ5KCkge1xuICBsZXQgd2luZG93ID0gYXJndW1lbnRzLmxlbmd0aCA+IDAgJiYgYXJndW1lbnRzWzBdICE9PSB1bmRlZmluZWQgPyBhcmd1bWVudHNbMF0gOiBnZXRHbG9iYWwoKTtcbiAgY29uc3QgRE9NUHVyaWZ5ID0gcm9vdCA9PiBjcmVhdGVET01QdXJpZnkocm9vdCk7XG4gIERPTVB1cmlmeS52ZXJzaW9uID0gJzMuMi41JztcbiAgRE9NUHVyaWZ5LnJlbW92ZWQgPSBbXTtcbiAgaWYgKCF3aW5kb3cgfHwgIXdpbmRvdy5kb2N1bWVudCB8fCB3aW5kb3cuZG9jdW1lbnQubm9kZVR5cGUgIT09IE5PREVfVFlQRS5kb2N1bWVudCB8fCAhd2luZG93LkVsZW1lbnQpIHtcbiAgICAvLyBOb3QgcnVubmluZyBpbiBhIGJyb3dzZXIsIHByb3ZpZGUgYSBmYWN0b3J5IGZ1bmN0aW9uXG4gICAgLy8gc28gdGhhdCB5b3UgY2FuIHBhc3MgeW91ciBvd24gV2luZG93XG4gICAgRE9NUHVyaWZ5LmlzU3VwcG9ydGVkID0gZmFsc2U7XG4gICAgcmV0dXJuIERPTVB1cmlmeTtcbiAgfVxuICBsZXQge1xuICAgIGRvY3VtZW50XG4gIH0gPSB3aW5kb3c7XG4gIGNvbnN0IG9yaWdpbmFsRG9jdW1lbnQgPSBkb2N1bWVudDtcbiAgY29uc3QgY3VycmVudFNjcmlwdCA9IG9yaWdpbmFsRG9jdW1lbnQuY3VycmVudFNjcmlwdDtcbiAgY29uc3Qge1xuICAgIERvY3VtZW50RnJhZ21lbnQsXG4gICAgSFRNTFRlbXBsYXRlRWxlbWVudCxcbiAgICBOb2RlLFxuICAgIEVsZW1lbnQsXG4gICAgTm9kZUZpbHRlcixcbiAgICBOYW1lZE5vZGVNYXAgPSB3aW5kb3cuTmFtZWROb2RlTWFwIHx8IHdpbmRvdy5Nb3pOYW1lZEF0dHJNYXAsXG4gICAgSFRNTEZvcm1FbGVtZW50LFxuICAgIERPTVBhcnNlcixcbiAgICB0cnVzdGVkVHlwZXNcbiAgfSA9IHdpbmRvdztcbiAgY29uc3QgRWxlbWVudFByb3RvdHlwZSA9IEVsZW1lbnQucHJvdG90eXBlO1xuICBjb25zdCBjbG9uZU5vZGUgPSBsb29rdXBHZXR0ZXIoRWxlbWVudFByb3RvdHlwZSwgJ2Nsb25lTm9kZScpO1xuICBjb25zdCByZW1vdmUgPSBsb29rdXBHZXR0ZXIoRWxlbWVudFByb3RvdHlwZSwgJ3JlbW92ZScpO1xuICBjb25zdCBnZXROZXh0U2libGluZyA9IGxvb2t1cEdldHRlcihFbGVtZW50UHJvdG90eXBlLCAnbmV4dFNpYmxpbmcnKTtcbiAgY29uc3QgZ2V0Q2hpbGROb2RlcyA9IGxvb2t1cEdldHRlcihFbGVtZW50UHJvdG90eXBlLCAnY2hpbGROb2RlcycpO1xuICBjb25zdCBnZXRQYXJlbnROb2RlID0gbG9va3VwR2V0dGVyKEVsZW1lbnRQcm90b3R5cGUsICdwYXJlbnROb2RlJyk7XG4gIC8vIEFzIHBlciBpc3N1ZSAjNDcsIHRoZSB3ZWItY29tcG9uZW50cyByZWdpc3RyeSBpcyBpbmhlcml0ZWQgYnkgYVxuICAvLyBuZXcgZG9jdW1lbnQgY3JlYXRlZCB2aWEgY3JlYXRlSFRNTERvY3VtZW50LiBBcyBwZXIgdGhlIHNwZWNcbiAgLy8gKGh0dHA6Ly93M2MuZ2l0aHViLmlvL3dlYmNvbXBvbmVudHMvc3BlYy9jdXN0b20vI2NyZWF0aW5nLWFuZC1wYXNzaW5nLXJlZ2lzdHJpZXMpXG4gIC8vIGEgbmV3IGVtcHR5IHJlZ2lzdHJ5IGlzIHVzZWQgd2hlbiBjcmVhdGluZyBhIHRlbXBsYXRlIGNvbnRlbnRzIG93bmVyXG4gIC8vIGRvY3VtZW50LCBzbyB3ZSB1c2UgdGhhdCBhcyBvdXIgcGFyZW50IGRvY3VtZW50IHRvIGVuc3VyZSBub3RoaW5nXG4gIC8vIGlzIGluaGVyaXRlZC5cbiAgaWYgKHR5cGVvZiBIVE1MVGVtcGxhdGVFbGVtZW50ID09PSAnZnVuY3Rpb24nKSB7XG4gICAgY29uc3QgdGVtcGxhdGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0ZW1wbGF0ZScpO1xuICAgIGlmICh0ZW1wbGF0ZS5jb250ZW50ICYmIHRlbXBsYXRlLmNvbnRlbnQub3duZXJEb2N1bWVudCkge1xuICAgICAgZG9jdW1lbnQgPSB0ZW1wbGF0ZS5jb250ZW50Lm93bmVyRG9jdW1lbnQ7XG4gICAgfVxuICB9XG4gIGxldCB0cnVzdGVkVHlwZXNQb2xpY3k7XG4gIGxldCBlbXB0eUhUTUwgPSAnJztcbiAgY29uc3Qge1xuICAgIGltcGxlbWVudGF0aW9uLFxuICAgIGNyZWF0ZU5vZGVJdGVyYXRvcixcbiAgICBjcmVhdGVEb2N1bWVudEZyYWdtZW50LFxuICAgIGdldEVsZW1lbnRzQnlUYWdOYW1lXG4gIH0gPSBkb2N1bWVudDtcbiAgY29uc3Qge1xuICAgIGltcG9ydE5vZGVcbiAgfSA9IG9yaWdpbmFsRG9jdW1lbnQ7XG4gIGxldCBob29rcyA9IF9jcmVhdGVIb29rc01hcCgpO1xuICAvKipcbiAgICogRXhwb3NlIHdoZXRoZXIgdGhpcyBicm93c2VyIHN1cHBvcnRzIHJ1bm5pbmcgdGhlIGZ1bGwgRE9NUHVyaWZ5LlxuICAgKi9cbiAgRE9NUHVyaWZ5LmlzU3VwcG9ydGVkID0gdHlwZW9mIGVudHJpZXMgPT09ICdmdW5jdGlvbicgJiYgdHlwZW9mIGdldFBhcmVudE5vZGUgPT09ICdmdW5jdGlvbicgJiYgaW1wbGVtZW50YXRpb24gJiYgaW1wbGVtZW50YXRpb24uY3JlYXRlSFRNTERvY3VtZW50ICE9PSB1bmRlZmluZWQ7XG4gIGNvbnN0IHtcbiAgICBNVVNUQUNIRV9FWFBSLFxuICAgIEVSQl9FWFBSLFxuICAgIFRNUExJVF9FWFBSLFxuICAgIERBVEFfQVRUUixcbiAgICBBUklBX0FUVFIsXG4gICAgSVNfU0NSSVBUX09SX0RBVEEsXG4gICAgQVRUUl9XSElURVNQQUNFLFxuICAgIENVU1RPTV9FTEVNRU5UXG4gIH0gPSBFWFBSRVNTSU9OUztcbiAgbGV0IHtcbiAgICBJU19BTExPV0VEX1VSSTogSVNfQUxMT1dFRF9VUkkkMVxuICB9ID0gRVhQUkVTU0lPTlM7XG4gIC8qKlxuICAgKiBXZSBjb25zaWRlciB0aGUgZWxlbWVudHMgYW5kIGF0dHJpYnV0ZXMgYmVsb3cgdG8gYmUgc2FmZS4gSWRlYWxseVxuICAgKiBkb24ndCBhZGQgYW55IG5ldyBvbmVzIGJ1dCBmZWVsIGZyZWUgdG8gcmVtb3ZlIHVud2FudGVkIG9uZXMuXG4gICAqL1xuICAvKiBhbGxvd2VkIGVsZW1lbnQgbmFtZXMgKi9cbiAgbGV0IEFMTE9XRURfVEFHUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfQUxMT1dFRF9UQUdTID0gYWRkVG9TZXQoe30sIFsuLi5odG1sJDEsIC4uLnN2ZyQxLCAuLi5zdmdGaWx0ZXJzLCAuLi5tYXRoTWwkMSwgLi4udGV4dF0pO1xuICAvKiBBbGxvd2VkIGF0dHJpYnV0ZSBuYW1lcyAqL1xuICBsZXQgQUxMT1dFRF9BVFRSID0gbnVsbDtcbiAgY29uc3QgREVGQVVMVF9BTExPV0VEX0FUVFIgPSBhZGRUb1NldCh7fSwgWy4uLmh0bWwsIC4uLnN2ZywgLi4ubWF0aE1sLCAuLi54bWxdKTtcbiAgLypcbiAgICogQ29uZmlndXJlIGhvdyBET01QdXJpZnkgc2hvdWxkIGhhbmRsZSBjdXN0b20gZWxlbWVudHMgYW5kIHRoZWlyIGF0dHJpYnV0ZXMgYXMgd2VsbCBhcyBjdXN0b21pemVkIGJ1aWx0LWluIGVsZW1lbnRzLlxuICAgKiBAcHJvcGVydHkge1JlZ0V4cHxGdW5jdGlvbnxudWxsfSB0YWdOYW1lQ2hlY2sgb25lIG9mIFtudWxsLCByZWdleFBhdHRlcm4sIHByZWRpY2F0ZV0uIERlZmF1bHQ6IGBudWxsYCAoZGlzYWxsb3cgYW55IGN1c3RvbSBlbGVtZW50cylcbiAgICogQHByb3BlcnR5IHtSZWdFeHB8RnVuY3Rpb258bnVsbH0gYXR0cmlidXRlTmFtZUNoZWNrIG9uZSBvZiBbbnVsbCwgcmVnZXhQYXR0ZXJuLCBwcmVkaWNhdGVdLiBEZWZhdWx0OiBgbnVsbGAgKGRpc2FsbG93IGFueSBhdHRyaWJ1dGVzIG5vdCBvbiB0aGUgYWxsb3cgbGlzdClcbiAgICogQHByb3BlcnR5IHtib29sZWFufSBhbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHMgYWxsb3cgY3VzdG9tIGVsZW1lbnRzIGRlcml2ZWQgZnJvbSBidWlsdC1pbnMgaWYgdGhleSBwYXNzIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjay4gRGVmYXVsdDogYGZhbHNlYC5cbiAgICovXG4gIGxldCBDVVNUT01fRUxFTUVOVF9IQU5ETElORyA9IE9iamVjdC5zZWFsKGNyZWF0ZShudWxsLCB7XG4gICAgdGFnTmFtZUNoZWNrOiB7XG4gICAgICB3cml0YWJsZTogdHJ1ZSxcbiAgICAgIGNvbmZpZ3VyYWJsZTogZmFsc2UsXG4gICAgICBlbnVtZXJhYmxlOiB0cnVlLFxuICAgICAgdmFsdWU6IG51bGxcbiAgICB9LFxuICAgIGF0dHJpYnV0ZU5hbWVDaGVjazoge1xuICAgICAgd3JpdGFibGU6IHRydWUsXG4gICAgICBjb25maWd1cmFibGU6IGZhbHNlLFxuICAgICAgZW51bWVyYWJsZTogdHJ1ZSxcbiAgICAgIHZhbHVlOiBudWxsXG4gICAgfSxcbiAgICBhbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHM6IHtcbiAgICAgIHdyaXRhYmxlOiB0cnVlLFxuICAgICAgY29uZmlndXJhYmxlOiBmYWxzZSxcbiAgICAgIGVudW1lcmFibGU6IHRydWUsXG4gICAgICB2YWx1ZTogZmFsc2VcbiAgICB9XG4gIH0pKTtcbiAgLyogRXhwbGljaXRseSBmb3JiaWRkZW4gdGFncyAob3ZlcnJpZGVzIEFMTE9XRURfVEFHUy9BRERfVEFHUykgKi9cbiAgbGV0IEZPUkJJRF9UQUdTID0gbnVsbDtcbiAgLyogRXhwbGljaXRseSBmb3JiaWRkZW4gYXR0cmlidXRlcyAob3ZlcnJpZGVzIEFMTE9XRURfQVRUUi9BRERfQVRUUikgKi9cbiAgbGV0IEZPUkJJRF9BVFRSID0gbnVsbDtcbiAgLyogRGVjaWRlIGlmIEFSSUEgYXR0cmlidXRlcyBhcmUgb2theSAqL1xuICBsZXQgQUxMT1dfQVJJQV9BVFRSID0gdHJ1ZTtcbiAgLyogRGVjaWRlIGlmIGN1c3RvbSBkYXRhIGF0dHJpYnV0ZXMgYXJlIG9rYXkgKi9cbiAgbGV0IEFMTE9XX0RBVEFfQVRUUiA9IHRydWU7XG4gIC8qIERlY2lkZSBpZiB1bmtub3duIHByb3RvY29scyBhcmUgb2theSAqL1xuICBsZXQgQUxMT1dfVU5LTk9XTl9QUk9UT0NPTFMgPSBmYWxzZTtcbiAgLyogRGVjaWRlIGlmIHNlbGYtY2xvc2luZyB0YWdzIGluIGF0dHJpYnV0ZXMgYXJlIGFsbG93ZWQuXG4gICAqIFVzdWFsbHkgcmVtb3ZlZCBkdWUgdG8gYSBtWFNTIGlzc3VlIGluIGpRdWVyeSAzLjAgKi9cbiAgbGV0IEFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiA9IHRydWU7XG4gIC8qIE91dHB1dCBzaG91bGQgYmUgc2FmZSBmb3IgY29tbW9uIHRlbXBsYXRlIGVuZ2luZXMuXG4gICAqIFRoaXMgbWVhbnMsIERPTVB1cmlmeSByZW1vdmVzIGRhdGEgYXR0cmlidXRlcywgbXVzdGFjaGVzIGFuZCBFUkJcbiAgICovXG4gIGxldCBTQUZFX0ZPUl9URU1QTEFURVMgPSBmYWxzZTtcbiAgLyogT3V0cHV0IHNob3VsZCBiZSBzYWZlIGV2ZW4gZm9yIFhNTCB1c2VkIHdpdGhpbiBIVE1MIGFuZCBhbGlrZS5cbiAgICogVGhpcyBtZWFucywgRE9NUHVyaWZ5IHJlbW92ZXMgY29tbWVudHMgd2hlbiBjb250YWluaW5nIHJpc2t5IGNvbnRlbnQuXG4gICAqL1xuICBsZXQgU0FGRV9GT1JfWE1MID0gdHJ1ZTtcbiAgLyogRGVjaWRlIGlmIGRvY3VtZW50IHdpdGggPGh0bWw+Li4uIHNob3VsZCBiZSByZXR1cm5lZCAqL1xuICBsZXQgV0hPTEVfRE9DVU1FTlQgPSBmYWxzZTtcbiAgLyogVHJhY2sgd2hldGhlciBjb25maWcgaXMgYWxyZWFkeSBzZXQgb24gdGhpcyBpbnN0YW5jZSBvZiBET01QdXJpZnkuICovXG4gIGxldCBTRVRfQ09ORklHID0gZmFsc2U7XG4gIC8qIERlY2lkZSBpZiBhbGwgZWxlbWVudHMgKGUuZy4gc3R5bGUsIHNjcmlwdCkgbXVzdCBiZSBjaGlsZHJlbiBvZlxuICAgKiBkb2N1bWVudC5ib2R5LiBCeSBkZWZhdWx0LCBicm93c2VycyBtaWdodCBtb3ZlIHRoZW0gdG8gZG9jdW1lbnQuaGVhZCAqL1xuICBsZXQgRk9SQ0VfQk9EWSA9IGZhbHNlO1xuICAvKiBEZWNpZGUgaWYgYSBET00gYEhUTUxCb2R5RWxlbWVudGAgc2hvdWxkIGJlIHJldHVybmVkLCBpbnN0ZWFkIG9mIGEgaHRtbFxuICAgKiBzdHJpbmcgKG9yIGEgVHJ1c3RlZEhUTUwgb2JqZWN0IGlmIFRydXN0ZWQgVHlwZXMgYXJlIHN1cHBvcnRlZCkuXG4gICAqIElmIGBXSE9MRV9ET0NVTUVOVGAgaXMgZW5hYmxlZCBhIGBIVE1MSHRtbEVsZW1lbnRgIHdpbGwgYmUgcmV0dXJuZWQgaW5zdGVhZFxuICAgKi9cbiAgbGV0IFJFVFVSTl9ET00gPSBmYWxzZTtcbiAgLyogRGVjaWRlIGlmIGEgRE9NIGBEb2N1bWVudEZyYWdtZW50YCBzaG91bGQgYmUgcmV0dXJuZWQsIGluc3RlYWQgb2YgYSBodG1sXG4gICAqIHN0cmluZyAgKG9yIGEgVHJ1c3RlZEhUTUwgb2JqZWN0IGlmIFRydXN0ZWQgVHlwZXMgYXJlIHN1cHBvcnRlZCkgKi9cbiAgbGV0IFJFVFVSTl9ET01fRlJBR01FTlQgPSBmYWxzZTtcbiAgLyogVHJ5IHRvIHJldHVybiBhIFRydXN0ZWQgVHlwZSBvYmplY3QgaW5zdGVhZCBvZiBhIHN0cmluZywgcmV0dXJuIGEgc3RyaW5nIGluXG4gICAqIGNhc2UgVHJ1c3RlZCBUeXBlcyBhcmUgbm90IHN1cHBvcnRlZCAgKi9cbiAgbGV0IFJFVFVSTl9UUlVTVEVEX1RZUEUgPSBmYWxzZTtcbiAgLyogT3V0cHV0IHNob3VsZCBiZSBmcmVlIGZyb20gRE9NIGNsb2JiZXJpbmcgYXR0YWNrcz9cbiAgICogVGhpcyBzYW5pdGl6ZXMgbWFya3VwcyBuYW1lZCB3aXRoIGNvbGxpZGluZywgY2xvYmJlcmFibGUgYnVpbHQtaW4gRE9NIEFQSXMuXG4gICAqL1xuICBsZXQgU0FOSVRJWkVfRE9NID0gdHJ1ZTtcbiAgLyogQWNoaWV2ZSBmdWxsIERPTSBDbG9iYmVyaW5nIHByb3RlY3Rpb24gYnkgaXNvbGF0aW5nIHRoZSBuYW1lc3BhY2Ugb2YgbmFtZWRcbiAgICogcHJvcGVydGllcyBhbmQgSlMgdmFyaWFibGVzLCBtaXRpZ2F0aW5nIGF0dGFja3MgdGhhdCBhYnVzZSB0aGUgSFRNTC9ET00gc3BlYyBydWxlcy5cbiAgICpcbiAgICogSFRNTC9ET00gc3BlYyBydWxlcyB0aGF0IGVuYWJsZSBET00gQ2xvYmJlcmluZzpcbiAgICogICAtIE5hbWVkIEFjY2VzcyBvbiBXaW5kb3cgKMKnNy4zLjMpXG4gICAqICAgLSBET00gVHJlZSBBY2Nlc3NvcnMgKMKnMy4xLjUpXG4gICAqICAgLSBGb3JtIEVsZW1lbnQgUGFyZW50LUNoaWxkIFJlbGF0aW9ucyAowqc0LjEwLjMpXG4gICAqICAgLSBJZnJhbWUgc3JjZG9jIC8gTmVzdGVkIFdpbmRvd1Byb3hpZXMgKMKnNC44LjUpXG4gICAqICAgLSBIVE1MQ29sbGVjdGlvbiAowqc0LjIuMTAuMilcbiAgICpcbiAgICogTmFtZXNwYWNlIGlzb2xhdGlvbiBpcyBpbXBsZW1lbnRlZCBieSBwcmVmaXhpbmcgYGlkYCBhbmQgYG5hbWVgIGF0dHJpYnV0ZXNcbiAgICogd2l0aCBhIGNvbnN0YW50IHN0cmluZywgaS5lLiwgYHVzZXItY29udGVudC1gXG4gICAqL1xuICBsZXQgU0FOSVRJWkVfTkFNRURfUFJPUFMgPSBmYWxzZTtcbiAgY29uc3QgU0FOSVRJWkVfTkFNRURfUFJPUFNfUFJFRklYID0gJ3VzZXItY29udGVudC0nO1xuICAvKiBLZWVwIGVsZW1lbnQgY29udGVudCB3aGVuIHJlbW92aW5nIGVsZW1lbnQ/ICovXG4gIGxldCBLRUVQX0NPTlRFTlQgPSB0cnVlO1xuICAvKiBJZiBhIGBOb2RlYCBpcyBwYXNzZWQgdG8gc2FuaXRpemUoKSwgdGhlbiBwZXJmb3JtcyBzYW5pdGl6YXRpb24gaW4tcGxhY2UgaW5zdGVhZFxuICAgKiBvZiBpbXBvcnRpbmcgaXQgaW50byBhIG5ldyBEb2N1bWVudCBhbmQgcmV0dXJuaW5nIGEgc2FuaXRpemVkIGNvcHkgKi9cbiAgbGV0IElOX1BMQUNFID0gZmFsc2U7XG4gIC8qIEFsbG93IHVzYWdlIG9mIHByb2ZpbGVzIGxpa2UgaHRtbCwgc3ZnIGFuZCBtYXRoTWwgKi9cbiAgbGV0IFVTRV9QUk9GSUxFUyA9IHt9O1xuICAvKiBUYWdzIHRvIGlnbm9yZSBjb250ZW50IG9mIHdoZW4gS0VFUF9DT05URU5UIGlzIHRydWUgKi9cbiAgbGV0IEZPUkJJRF9DT05URU5UUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfRk9SQklEX0NPTlRFTlRTID0gYWRkVG9TZXQoe30sIFsnYW5ub3RhdGlvbi14bWwnLCAnYXVkaW8nLCAnY29sZ3JvdXAnLCAnZGVzYycsICdmb3JlaWdub2JqZWN0JywgJ2hlYWQnLCAnaWZyYW1lJywgJ21hdGgnLCAnbWknLCAnbW4nLCAnbW8nLCAnbXMnLCAnbXRleHQnLCAnbm9lbWJlZCcsICdub2ZyYW1lcycsICdub3NjcmlwdCcsICdwbGFpbnRleHQnLCAnc2NyaXB0JywgJ3N0eWxlJywgJ3N2ZycsICd0ZW1wbGF0ZScsICd0aGVhZCcsICd0aXRsZScsICd2aWRlbycsICd4bXAnXSk7XG4gIC8qIFRhZ3MgdGhhdCBhcmUgc2FmZSBmb3IgZGF0YTogVVJJcyAqL1xuICBsZXQgREFUQV9VUklfVEFHUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfREFUQV9VUklfVEFHUyA9IGFkZFRvU2V0KHt9LCBbJ2F1ZGlvJywgJ3ZpZGVvJywgJ2ltZycsICdzb3VyY2UnLCAnaW1hZ2UnLCAndHJhY2snXSk7XG4gIC8qIEF0dHJpYnV0ZXMgc2FmZSBmb3IgdmFsdWVzIGxpa2UgXCJqYXZhc2NyaXB0OlwiICovXG4gIGxldCBVUklfU0FGRV9BVFRSSUJVVEVTID0gbnVsbDtcbiAgY29uc3QgREVGQVVMVF9VUklfU0FGRV9BVFRSSUJVVEVTID0gYWRkVG9TZXQoe30sIFsnYWx0JywgJ2NsYXNzJywgJ2ZvcicsICdpZCcsICdsYWJlbCcsICduYW1lJywgJ3BhdHRlcm4nLCAncGxhY2Vob2xkZXInLCAncm9sZScsICdzdW1tYXJ5JywgJ3RpdGxlJywgJ3ZhbHVlJywgJ3N0eWxlJywgJ3htbG5zJ10pO1xuICBjb25zdCBNQVRITUxfTkFNRVNQQUNFID0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTgvTWF0aC9NYXRoTUwnO1xuICBjb25zdCBTVkdfTkFNRVNQQUNFID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJztcbiAgY29uc3QgSFRNTF9OQU1FU1BBQ0UgPSAnaHR0cDovL3d3dy53My5vcmcvMTk5OS94aHRtbCc7XG4gIC8qIERvY3VtZW50IG5hbWVzcGFjZSAqL1xuICBsZXQgTkFNRVNQQUNFID0gSFRNTF9OQU1FU1BBQ0U7XG4gIGxldCBJU19FTVBUWV9JTlBVVCA9IGZhbHNlO1xuICAvKiBBbGxvd2VkIFhIVE1MK1hNTCBuYW1lc3BhY2VzICovXG4gIGxldCBBTExPV0VEX05BTUVTUEFDRVMgPSBudWxsO1xuICBjb25zdCBERUZBVUxUX0FMTE9XRURfTkFNRVNQQUNFUyA9IGFkZFRvU2V0KHt9LCBbTUFUSE1MX05BTUVTUEFDRSwgU1ZHX05BTUVTUEFDRSwgSFRNTF9OQU1FU1BBQ0VdLCBzdHJpbmdUb1N0cmluZyk7XG4gIGxldCBNQVRITUxfVEVYVF9JTlRFR1JBVElPTl9QT0lOVFMgPSBhZGRUb1NldCh7fSwgWydtaScsICdtbycsICdtbicsICdtcycsICdtdGV4dCddKTtcbiAgbGV0IEhUTUxfSU5URUdSQVRJT05fUE9JTlRTID0gYWRkVG9TZXQoe30sIFsnYW5ub3RhdGlvbi14bWwnXSk7XG4gIC8vIENlcnRhaW4gZWxlbWVudHMgYXJlIGFsbG93ZWQgaW4gYm90aCBTVkcgYW5kIEhUTUxcbiAgLy8gbmFtZXNwYWNlLiBXZSBuZWVkIHRvIHNwZWNpZnkgdGhlbSBleHBsaWNpdGx5XG4gIC8vIHNvIHRoYXQgdGhleSBkb24ndCBnZXQgZXJyb25lb3VzbHkgZGVsZXRlZCBmcm9tXG4gIC8vIEhUTUwgbmFtZXNwYWNlLlxuICBjb25zdCBDT01NT05fU1ZHX0FORF9IVE1MX0VMRU1FTlRTID0gYWRkVG9TZXQoe30sIFsndGl0bGUnLCAnc3R5bGUnLCAnZm9udCcsICdhJywgJ3NjcmlwdCddKTtcbiAgLyogUGFyc2luZyBvZiBzdHJpY3QgWEhUTUwgZG9jdW1lbnRzICovXG4gIGxldCBQQVJTRVJfTUVESUFfVFlQRSA9IG51bGw7XG4gIGNvbnN0IFNVUFBPUlRFRF9QQVJTRVJfTUVESUFfVFlQRVMgPSBbJ2FwcGxpY2F0aW9uL3hodG1sK3htbCcsICd0ZXh0L2h0bWwnXTtcbiAgY29uc3QgREVGQVVMVF9QQVJTRVJfTUVESUFfVFlQRSA9ICd0ZXh0L2h0bWwnO1xuICBsZXQgdHJhbnNmb3JtQ2FzZUZ1bmMgPSBudWxsO1xuICAvKiBLZWVwIGEgcmVmZXJlbmNlIHRvIGNvbmZpZyB0byBwYXNzIHRvIGhvb2tzICovXG4gIGxldCBDT05GSUcgPSBudWxsO1xuICAvKiBJZGVhbGx5LCBkbyBub3QgdG91Y2ggYW55dGhpbmcgYmVsb3cgdGhpcyBsaW5lICovXG4gIC8qIF9fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX18gKi9cbiAgY29uc3QgZm9ybUVsZW1lbnQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdmb3JtJyk7XG4gIGNvbnN0IGlzUmVnZXhPckZ1bmN0aW9uID0gZnVuY3Rpb24gaXNSZWdleE9yRnVuY3Rpb24odGVzdFZhbHVlKSB7XG4gICAgcmV0dXJuIHRlc3RWYWx1ZSBpbnN0YW5jZW9mIFJlZ0V4cCB8fCB0ZXN0VmFsdWUgaW5zdGFuY2VvZiBGdW5jdGlvbjtcbiAgfTtcbiAgLyoqXG4gICAqIF9wYXJzZUNvbmZpZ1xuICAgKlxuICAgKiBAcGFyYW0gY2ZnIG9wdGlvbmFsIGNvbmZpZyBsaXRlcmFsXG4gICAqL1xuICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgY29tcGxleGl0eVxuICBjb25zdCBfcGFyc2VDb25maWcgPSBmdW5jdGlvbiBfcGFyc2VDb25maWcoKSB7XG4gICAgbGV0IGNmZyA9IGFyZ3VtZW50cy5sZW5ndGggPiAwICYmIGFyZ3VtZW50c1swXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzBdIDoge307XG4gICAgaWYgKENPTkZJRyAmJiBDT05GSUcgPT09IGNmZykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvKiBTaGllbGQgY29uZmlndXJhdGlvbiBvYmplY3QgZnJvbSB0YW1wZXJpbmcgKi9cbiAgICBpZiAoIWNmZyB8fCB0eXBlb2YgY2ZnICE9PSAnb2JqZWN0Jykge1xuICAgICAgY2ZnID0ge307XG4gICAgfVxuICAgIC8qIFNoaWVsZCBjb25maWd1cmF0aW9uIG9iamVjdCBmcm9tIHByb3RvdHlwZSBwb2xsdXRpb24gKi9cbiAgICBjZmcgPSBjbG9uZShjZmcpO1xuICAgIFBBUlNFUl9NRURJQV9UWVBFID1cbiAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItaW5jbHVkZXNcbiAgICBTVVBQT1JURURfUEFSU0VSX01FRElBX1RZUEVTLmluZGV4T2YoY2ZnLlBBUlNFUl9NRURJQV9UWVBFKSA9PT0gLTEgPyBERUZBVUxUX1BBUlNFUl9NRURJQV9UWVBFIDogY2ZnLlBBUlNFUl9NRURJQV9UWVBFO1xuICAgIC8vIEhUTUwgdGFncyBhbmQgYXR0cmlidXRlcyBhcmUgbm90IGNhc2Utc2Vuc2l0aXZlLCBjb252ZXJ0aW5nIHRvIGxvd2VyY2FzZS4gS2VlcGluZyBYSFRNTCBhcyBpcy5cbiAgICB0cmFuc2Zvcm1DYXNlRnVuYyA9IFBBUlNFUl9NRURJQV9UWVBFID09PSAnYXBwbGljYXRpb24veGh0bWwreG1sJyA/IHN0cmluZ1RvU3RyaW5nIDogc3RyaW5nVG9Mb3dlckNhc2U7XG4gICAgLyogU2V0IGNvbmZpZ3VyYXRpb24gcGFyYW1ldGVycyAqL1xuICAgIEFMTE9XRURfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfVEFHUycpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfQUxMT1dFRF9UQUdTO1xuICAgIEFMTE9XRURfQVRUUiA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfQVRUUicpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX0FUVFIsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfQUxMT1dFRF9BVFRSO1xuICAgIEFMTE9XRURfTkFNRVNQQUNFUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfTkFNRVNQQUNFUycpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX05BTUVTUEFDRVMsIHN0cmluZ1RvU3RyaW5nKSA6IERFRkFVTFRfQUxMT1dFRF9OQU1FU1BBQ0VTO1xuICAgIFVSSV9TQUZFX0FUVFJJQlVURVMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdBRERfVVJJX1NBRkVfQVRUUicpID8gYWRkVG9TZXQoY2xvbmUoREVGQVVMVF9VUklfU0FGRV9BVFRSSUJVVEVTKSwgY2ZnLkFERF9VUklfU0FGRV9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiBERUZBVUxUX1VSSV9TQUZFX0FUVFJJQlVURVM7XG4gICAgREFUQV9VUklfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FERF9EQVRBX1VSSV9UQUdTJykgPyBhZGRUb1NldChjbG9uZShERUZBVUxUX0RBVEFfVVJJX1RBR1MpLCBjZmcuQUREX0RBVEFfVVJJX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfREFUQV9VUklfVEFHUztcbiAgICBGT1JCSURfQ09OVEVOVFMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdGT1JCSURfQ09OVEVOVFMnKSA/IGFkZFRvU2V0KHt9LCBjZmcuRk9SQklEX0NPTlRFTlRTLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiBERUZBVUxUX0ZPUkJJRF9DT05URU5UUztcbiAgICBGT1JCSURfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0ZPUkJJRF9UQUdTJykgPyBhZGRUb1NldCh7fSwgY2ZnLkZPUkJJRF9UQUdTLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiB7fTtcbiAgICBGT1JCSURfQVRUUiA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0ZPUkJJRF9BVFRSJykgPyBhZGRUb1NldCh7fSwgY2ZnLkZPUkJJRF9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiB7fTtcbiAgICBVU0VfUFJPRklMRVMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdVU0VfUFJPRklMRVMnKSA/IGNmZy5VU0VfUFJPRklMRVMgOiBmYWxzZTtcbiAgICBBTExPV19BUklBX0FUVFIgPSBjZmcuQUxMT1dfQVJJQV9BVFRSICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgQUxMT1dfREFUQV9BVFRSID0gY2ZnLkFMTE9XX0RBVEFfQVRUUiAhPT0gZmFsc2U7IC8vIERlZmF1bHQgdHJ1ZVxuICAgIEFMTE9XX1VOS05PV05fUFJPVE9DT0xTID0gY2ZnLkFMTE9XX1VOS05PV05fUFJPVE9DT0xTIHx8IGZhbHNlOyAvLyBEZWZhdWx0IGZhbHNlXG4gICAgQUxMT1dfU0VMRl9DTE9TRV9JTl9BVFRSID0gY2ZnLkFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiAhPT0gZmFsc2U7IC8vIERlZmF1bHQgdHJ1ZVxuICAgIFNBRkVfRk9SX1RFTVBMQVRFUyA9IGNmZy5TQUZFX0ZPUl9URU1QTEFURVMgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBTQUZFX0ZPUl9YTUwgPSBjZmcuU0FGRV9GT1JfWE1MICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgV0hPTEVfRE9DVU1FTlQgPSBjZmcuV0hPTEVfRE9DVU1FTlQgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fRE9NID0gY2ZnLlJFVFVSTl9ET00gfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fRE9NX0ZSQUdNRU5UID0gY2ZnLlJFVFVSTl9ET01fRlJBR01FTlQgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fVFJVU1RFRF9UWVBFID0gY2ZnLlJFVFVSTl9UUlVTVEVEX1RZUEUgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBGT1JDRV9CT0RZID0gY2ZnLkZPUkNFX0JPRFkgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBTQU5JVElaRV9ET00gPSBjZmcuU0FOSVRJWkVfRE9NICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgU0FOSVRJWkVfTkFNRURfUFJPUFMgPSBjZmcuU0FOSVRJWkVfTkFNRURfUFJPUFMgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBLRUVQX0NPTlRFTlQgPSBjZmcuS0VFUF9DT05URU5UICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgSU5fUExBQ0UgPSBjZmcuSU5fUExBQ0UgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBJU19BTExPV0VEX1VSSSQxID0gY2ZnLkFMTE9XRURfVVJJX1JFR0VYUCB8fCBJU19BTExPV0VEX1VSSTtcbiAgICBOQU1FU1BBQ0UgPSBjZmcuTkFNRVNQQUNFIHx8IEhUTUxfTkFNRVNQQUNFO1xuICAgIE1BVEhNTF9URVhUX0lOVEVHUkFUSU9OX1BPSU5UUyA9IGNmZy5NQVRITUxfVEVYVF9JTlRFR1JBVElPTl9QT0lOVFMgfHwgTUFUSE1MX1RFWFRfSU5URUdSQVRJT05fUE9JTlRTO1xuICAgIEhUTUxfSU5URUdSQVRJT05fUE9JTlRTID0gY2ZnLkhUTUxfSU5URUdSQVRJT05fUE9JTlRTIHx8IEhUTUxfSU5URUdSQVRJT05fUE9JTlRTO1xuICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HID0gY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HIHx8IHt9O1xuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgaXNSZWdleE9yRnVuY3Rpb24oY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjaykpIHtcbiAgICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayA9IGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2s7XG4gICAgfVxuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgaXNSZWdleE9yRnVuY3Rpb24oY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjaykpIHtcbiAgICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayA9IGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy5hdHRyaWJ1dGVOYW1lQ2hlY2s7XG4gICAgfVxuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgdHlwZW9mIGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy5hbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHMgPT09ICdib29sZWFuJykge1xuICAgICAgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYWxsb3dDdXN0b21pemVkQnVpbHRJbkVsZW1lbnRzID0gY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmFsbG93Q3VzdG9taXplZEJ1aWx0SW5FbGVtZW50cztcbiAgICB9XG4gICAgaWYgKFNBRkVfRk9SX1RFTVBMQVRFUykge1xuICAgICAgQUxMT1dfREFUQV9BVFRSID0gZmFsc2U7XG4gICAgfVxuICAgIGlmIChSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICBSRVRVUk5fRE9NID0gdHJ1ZTtcbiAgICB9XG4gICAgLyogUGFyc2UgcHJvZmlsZSBpbmZvICovXG4gICAgaWYgKFVTRV9QUk9GSUxFUykge1xuICAgICAgQUxMT1dFRF9UQUdTID0gYWRkVG9TZXQoe30sIHRleHQpO1xuICAgICAgQUxMT1dFRF9BVFRSID0gW107XG4gICAgICBpZiAoVVNFX1BST0ZJTEVTLmh0bWwgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBodG1sJDEpO1xuICAgICAgICBhZGRUb1NldChBTExPV0VEX0FUVFIsIGh0bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5zdmcgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBzdmckMSk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgc3ZnKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5zdmdGaWx0ZXJzID09PSB0cnVlKSB7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfVEFHUywgc3ZnRmlsdGVycyk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgc3ZnKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5tYXRoTWwgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBtYXRoTWwkMSk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgbWF0aE1sKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgIH1cbiAgICAvKiBNZXJnZSBjb25maWd1cmF0aW9uIHBhcmFtZXRlcnMgKi9cbiAgICBpZiAoY2ZnLkFERF9UQUdTKSB7XG4gICAgICBpZiAoQUxMT1dFRF9UQUdTID09PSBERUZBVUxUX0FMTE9XRURfVEFHUykge1xuICAgICAgICBBTExPV0VEX1RBR1MgPSBjbG9uZShBTExPV0VEX1RBR1MpO1xuICAgICAgfVxuICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBjZmcuQUREX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKTtcbiAgICB9XG4gICAgaWYgKGNmZy5BRERfQVRUUikge1xuICAgICAgaWYgKEFMTE9XRURfQVRUUiA9PT0gREVGQVVMVF9BTExPV0VEX0FUVFIpIHtcbiAgICAgICAgQUxMT1dFRF9BVFRSID0gY2xvbmUoQUxMT1dFRF9BVFRSKTtcbiAgICAgIH1cbiAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgY2ZnLkFERF9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYyk7XG4gICAgfVxuICAgIGlmIChjZmcuQUREX1VSSV9TQUZFX0FUVFIpIHtcbiAgICAgIGFkZFRvU2V0KFVSSV9TQUZFX0FUVFJJQlVURVMsIGNmZy5BRERfVVJJX1NBRkVfQVRUUiwgdHJhbnNmb3JtQ2FzZUZ1bmMpO1xuICAgIH1cbiAgICBpZiAoY2ZnLkZPUkJJRF9DT05URU5UUykge1xuICAgICAgaWYgKEZPUkJJRF9DT05URU5UUyA9PT0gREVGQVVMVF9GT1JCSURfQ09OVEVOVFMpIHtcbiAgICAgICAgRk9SQklEX0NPTlRFTlRTID0gY2xvbmUoRk9SQklEX0NPTlRFTlRTKTtcbiAgICAgIH1cbiAgICAgIGFkZFRvU2V0KEZPUkJJRF9DT05URU5UUywgY2ZnLkZPUkJJRF9DT05URU5UUywgdHJhbnNmb3JtQ2FzZUZ1bmMpO1xuICAgIH1cbiAgICAvKiBBZGQgI3RleHQgaW4gY2FzZSBLRUVQX0NPTlRFTlQgaXMgc2V0IHRvIHRydWUgKi9cbiAgICBpZiAoS0VFUF9DT05URU5UKSB7XG4gICAgICBBTExPV0VEX1RBR1NbJyN0ZXh0J10gPSB0cnVlO1xuICAgIH1cbiAgICAvKiBBZGQgaHRtbCwgaGVhZCBhbmQgYm9keSB0byBBTExPV0VEX1RBR1MgaW4gY2FzZSBXSE9MRV9ET0NVTUVOVCBpcyB0cnVlICovXG4gICAgaWYgKFdIT0xFX0RPQ1VNRU5UKSB7XG4gICAgICBhZGRUb1NldChBTExPV0VEX1RBR1MsIFsnaHRtbCcsICdoZWFkJywgJ2JvZHknXSk7XG4gICAgfVxuICAgIC8qIEFkZCB0Ym9keSB0byBBTExPV0VEX1RBR1MgaW4gY2FzZSB0YWJsZXMgYXJlIHBlcm1pdHRlZCwgc2VlICMyODYsICMzNjUgKi9cbiAgICBpZiAoQUxMT1dFRF9UQUdTLnRhYmxlKSB7XG4gICAgICBhZGRUb1NldChBTExPV0VEX1RBR1MsIFsndGJvZHknXSk7XG4gICAgICBkZWxldGUgRk9SQklEX1RBR1MudGJvZHk7XG4gICAgfVxuICAgIGlmIChjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1kpIHtcbiAgICAgIGlmICh0eXBlb2YgY2ZnLlRSVVNURURfVFlQRVNfUE9MSUNZLmNyZWF0ZUhUTUwgIT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgdGhyb3cgdHlwZUVycm9yQ3JlYXRlKCdUUlVTVEVEX1RZUEVTX1BPTElDWSBjb25maWd1cmF0aW9uIG9wdGlvbiBtdXN0IHByb3ZpZGUgYSBcImNyZWF0ZUhUTUxcIiBob29rLicpO1xuICAgICAgfVxuICAgICAgaWYgKHR5cGVvZiBjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1kuY3JlYXRlU2NyaXB0VVJMICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHRocm93IHR5cGVFcnJvckNyZWF0ZSgnVFJVU1RFRF9UWVBFU19QT0xJQ1kgY29uZmlndXJhdGlvbiBvcHRpb24gbXVzdCBwcm92aWRlIGEgXCJjcmVhdGVTY3JpcHRVUkxcIiBob29rLicpO1xuICAgICAgfVxuICAgICAgLy8gT3ZlcndyaXRlIGV4aXN0aW5nIFRydXN0ZWRUeXBlcyBwb2xpY3kuXG4gICAgICB0cnVzdGVkVHlwZXNQb2xpY3kgPSBjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1k7XG4gICAgICAvLyBTaWduIGxvY2FsIHZhcmlhYmxlcyByZXF1aXJlZCBieSBgc2FuaXRpemVgLlxuICAgICAgZW1wdHlIVE1MID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwoJycpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBVbmluaXRpYWxpemVkIHBvbGljeSwgYXR0ZW1wdCB0byBpbml0aWFsaXplIHRoZSBpbnRlcm5hbCBkb21wdXJpZnkgcG9saWN5LlxuICAgICAgaWYgKHRydXN0ZWRUeXBlc1BvbGljeSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICAgIHRydXN0ZWRUeXBlc1BvbGljeSA9IF9jcmVhdGVUcnVzdGVkVHlwZXNQb2xpY3kodHJ1c3RlZFR5cGVzLCBjdXJyZW50U2NyaXB0KTtcbiAgICAgIH1cbiAgICAgIC8vIElmIGNyZWF0aW5nIHRoZSBpbnRlcm5hbCBwb2xpY3kgc3VjY2VlZGVkIHNpZ24gaW50ZXJuYWwgdmFyaWFibGVzLlxuICAgICAgaWYgKHRydXN0ZWRUeXBlc1BvbGljeSAhPT0gbnVsbCAmJiB0eXBlb2YgZW1wdHlIVE1MID09PSAnc3RyaW5nJykge1xuICAgICAgICBlbXB0eUhUTUwgPSB0cnVzdGVkVHlwZXNQb2xpY3kuY3JlYXRlSFRNTCgnJyk7XG4gICAgICB9XG4gICAgfVxuICAgIC8vIFByZXZlbnQgZnVydGhlciBtYW5pcHVsYXRpb24gb2YgY29uZmlndXJhdGlvbi5cbiAgICAvLyBOb3QgYXZhaWxhYmxlIGluIElFOCwgU2FmYXJpIDUsIGV0Yy5cbiAgICBpZiAoZnJlZXplKSB7XG4gICAgICBmcmVlemUoY2ZnKTtcbiAgICB9XG4gICAgQ09ORklHID0gY2ZnO1xuICB9O1xuICAvKiBLZWVwIHRyYWNrIG9mIGFsbCBwb3NzaWJsZSBTVkcgYW5kIE1hdGhNTCB0YWdzXG4gICAqIHNvIHRoYXQgd2UgY2FuIHBlcmZvcm0gdGhlIG5hbWVzcGFjZSBjaGVja3NcbiAgICogY29ycmVjdGx5LiAqL1xuICBjb25zdCBBTExfU1ZHX1RBR1MgPSBhZGRUb1NldCh7fSwgWy4uLnN2ZyQxLCAuLi5zdmdGaWx0ZXJzLCAuLi5zdmdEaXNhbGxvd2VkXSk7XG4gIGNvbnN0IEFMTF9NQVRITUxfVEFHUyA9IGFkZFRvU2V0KHt9LCBbLi4ubWF0aE1sJDEsIC4uLm1hdGhNbERpc2FsbG93ZWRdKTtcbiAgLyoqXG4gICAqIEBwYXJhbSBlbGVtZW50IGEgRE9NIGVsZW1lbnQgd2hvc2UgbmFtZXNwYWNlIGlzIGJlaW5nIGNoZWNrZWRcbiAgICogQHJldHVybnMgUmV0dXJuIGZhbHNlIGlmIHRoZSBlbGVtZW50IGhhcyBhXG4gICAqICBuYW1lc3BhY2UgdGhhdCBhIHNwZWMtY29tcGxpYW50IHBhcnNlciB3b3VsZCBuZXZlclxuICAgKiAgcmV0dXJuLiBSZXR1cm4gdHJ1ZSBvdGhlcndpc2UuXG4gICAqL1xuICBjb25zdCBfY2hlY2tWYWxpZE5hbWVzcGFjZSA9IGZ1bmN0aW9uIF9jaGVja1ZhbGlkTmFtZXNwYWNlKGVsZW1lbnQpIHtcbiAgICBsZXQgcGFyZW50ID0gZ2V0UGFyZW50Tm9kZShlbGVtZW50KTtcbiAgICAvLyBJbiBKU0RPTSwgaWYgd2UncmUgaW5zaWRlIHNoYWRvdyBET00sIHRoZW4gcGFyZW50Tm9kZVxuICAgIC8vIGNhbiBiZSBudWxsLiBXZSBqdXN0IHNpbXVsYXRlIHBhcmVudCBpbiB0aGlzIGNhc2UuXG4gICAgaWYgKCFwYXJlbnQgfHwgIXBhcmVudC50YWdOYW1lKSB7XG4gICAgICBwYXJlbnQgPSB7XG4gICAgICAgIG5hbWVzcGFjZVVSSTogTkFNRVNQQUNFLFxuICAgICAgICB0YWdOYW1lOiAndGVtcGxhdGUnXG4gICAgICB9O1xuICAgIH1cbiAgICBjb25zdCB0YWdOYW1lID0gc3RyaW5nVG9Mb3dlckNhc2UoZWxlbWVudC50YWdOYW1lKTtcbiAgICBjb25zdCBwYXJlbnRUYWdOYW1lID0gc3RyaW5nVG9Mb3dlckNhc2UocGFyZW50LnRhZ05hbWUpO1xuICAgIGlmICghQUxMT1dFRF9OQU1FU1BBQ0VTW2VsZW1lbnQubmFtZXNwYWNlVVJJXSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAoZWxlbWVudC5uYW1lc3BhY2VVUkkgPT09IFNWR19OQU1FU1BBQ0UpIHtcbiAgICAgIC8vIFRoZSBvbmx5IHdheSB0byBzd2l0Y2ggZnJvbSBIVE1MIG5hbWVzcGFjZSB0byBTVkdcbiAgICAgIC8vIGlzIHZpYSA8c3ZnPi4gSWYgaXQgaGFwcGVucyB2aWEgYW55IG90aGVyIHRhZywgdGhlblxuICAgICAgLy8gaXQgc2hvdWxkIGJlIGtpbGxlZC5cbiAgICAgIGlmIChwYXJlbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ3N2Zyc7XG4gICAgICB9XG4gICAgICAvLyBUaGUgb25seSB3YXkgdG8gc3dpdGNoIGZyb20gTWF0aE1MIHRvIFNWRyBpcyB2aWFgXG4gICAgICAvLyBzdmcgaWYgcGFyZW50IGlzIGVpdGhlciA8YW5ub3RhdGlvbi14bWw+IG9yIE1hdGhNTFxuICAgICAgLy8gdGV4dCBpbnRlZ3JhdGlvbiBwb2ludHMuXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gTUFUSE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ3N2ZycgJiYgKHBhcmVudFRhZ05hbWUgPT09ICdhbm5vdGF0aW9uLXhtbCcgfHwgTUFUSE1MX1RFWFRfSU5URUdSQVRJT05fUE9JTlRTW3BhcmVudFRhZ05hbWVdKTtcbiAgICAgIH1cbiAgICAgIC8vIFdlIG9ubHkgYWxsb3cgZWxlbWVudHMgdGhhdCBhcmUgZGVmaW5lZCBpbiBTVkdcbiAgICAgIC8vIHNwZWMuIEFsbCBvdGhlcnMgYXJlIGRpc2FsbG93ZWQgaW4gU1ZHIG5hbWVzcGFjZS5cbiAgICAgIHJldHVybiBCb29sZWFuKEFMTF9TVkdfVEFHU1t0YWdOYW1lXSk7XG4gICAgfVxuICAgIGlmIChlbGVtZW50Lm5hbWVzcGFjZVVSSSA9PT0gTUFUSE1MX05BTUVTUEFDRSkge1xuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIEhUTUwgbmFtZXNwYWNlIHRvIE1hdGhNTFxuICAgICAgLy8gaXMgdmlhIDxtYXRoPi4gSWYgaXQgaGFwcGVucyB2aWEgYW55IG90aGVyIHRhZywgdGhlblxuICAgICAgLy8gaXQgc2hvdWxkIGJlIGtpbGxlZC5cbiAgICAgIGlmIChwYXJlbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ21hdGgnO1xuICAgICAgfVxuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIFNWRyB0byBNYXRoTUwgaXMgdmlhXG4gICAgICAvLyA8bWF0aD4gYW5kIEhUTUwgaW50ZWdyYXRpb24gcG9pbnRzXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gU1ZHX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ21hdGgnICYmIEhUTUxfSU5URUdSQVRJT05fUE9JTlRTW3BhcmVudFRhZ05hbWVdO1xuICAgICAgfVxuICAgICAgLy8gV2Ugb25seSBhbGxvdyBlbGVtZW50cyB0aGF0IGFyZSBkZWZpbmVkIGluIE1hdGhNTFxuICAgICAgLy8gc3BlYy4gQWxsIG90aGVycyBhcmUgZGlzYWxsb3dlZCBpbiBNYXRoTUwgbmFtZXNwYWNlLlxuICAgICAgcmV0dXJuIEJvb2xlYW4oQUxMX01BVEhNTF9UQUdTW3RhZ05hbWVdKTtcbiAgICB9XG4gICAgaWYgKGVsZW1lbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIFNWRyB0byBIVE1MIGlzIHZpYVxuICAgICAgLy8gSFRNTCBpbnRlZ3JhdGlvbiBwb2ludHMsIGFuZCBmcm9tIE1hdGhNTCB0byBIVE1MXG4gICAgICAvLyBpcyB2aWEgTWF0aE1MIHRleHQgaW50ZWdyYXRpb24gcG9pbnRzXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gU1ZHX05BTUVTUEFDRSAmJiAhSFRNTF9JTlRFR1JBVElPTl9QT0lOVFNbcGFyZW50VGFnTmFtZV0pIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgaWYgKHBhcmVudC5uYW1lc3BhY2VVUkkgPT09IE1BVEhNTF9OQU1FU1BBQ0UgJiYgIU1BVEhNTF9URVhUX0lOVEVHUkFUSU9OX1BPSU5UU1twYXJlbnRUYWdOYW1lXSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICAvLyBXZSBkaXNhbGxvdyB0YWdzIHRoYXQgYXJlIHNwZWNpZmljIGZvciBNYXRoTUxcbiAgICAgIC8vIG9yIFNWRyBhbmQgc2hvdWxkIG5ldmVyIGFwcGVhciBpbiBIVE1MIG5hbWVzcGFjZVxuICAgICAgcmV0dXJuICFBTExfTUFUSE1MX1RBR1NbdGFnTmFtZV0gJiYgKENPTU1PTl9TVkdfQU5EX0hUTUxfRUxFTUVOVFNbdGFnTmFtZV0gfHwgIUFMTF9TVkdfVEFHU1t0YWdOYW1lXSk7XG4gICAgfVxuICAgIC8vIEZvciBYSFRNTCBhbmQgWE1MIGRvY3VtZW50cyB0aGF0IHN1cHBvcnQgY3VzdG9tIG5hbWVzcGFjZXNcbiAgICBpZiAoUEFSU0VSX01FRElBX1RZUEUgPT09ICdhcHBsaWNhdGlvbi94aHRtbCt4bWwnICYmIEFMTE9XRURfTkFNRVNQQUNFU1tlbGVtZW50Lm5hbWVzcGFjZVVSSV0pIHtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvLyBUaGUgY29kZSBzaG91bGQgbmV2ZXIgcmVhY2ggdGhpcyBwbGFjZSAodGhpcyBtZWFuc1xuICAgIC8vIHRoYXQgdGhlIGVsZW1lbnQgc29tZWhvdyBnb3QgbmFtZXNwYWNlIHRoYXQgaXMgbm90XG4gICAgLy8gSFRNTCwgU1ZHLCBNYXRoTUwgb3IgYWxsb3dlZCB2aWEgQUxMT1dFRF9OQU1FU1BBQ0VTKS5cbiAgICAvLyBSZXR1cm4gZmFsc2UganVzdCBpbiBjYXNlLlxuICAgIHJldHVybiBmYWxzZTtcbiAgfTtcbiAgLyoqXG4gICAqIF9mb3JjZVJlbW92ZVxuICAgKlxuICAgKiBAcGFyYW0gbm9kZSBhIERPTSBub2RlXG4gICAqL1xuICBjb25zdCBfZm9yY2VSZW1vdmUgPSBmdW5jdGlvbiBfZm9yY2VSZW1vdmUobm9kZSkge1xuICAgIGFycmF5UHVzaChET01QdXJpZnkucmVtb3ZlZCwge1xuICAgICAgZWxlbWVudDogbm9kZVxuICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItZG9tLW5vZGUtcmVtb3ZlXG4gICAgICBnZXRQYXJlbnROb2RlKG5vZGUpLnJlbW92ZUNoaWxkKG5vZGUpO1xuICAgIH0gY2F0Y2ggKF8pIHtcbiAgICAgIHJlbW92ZShub2RlKTtcbiAgICB9XG4gIH07XG4gIC8qKlxuICAgKiBfcmVtb3ZlQXR0cmlidXRlXG4gICAqXG4gICAqIEBwYXJhbSBuYW1lIGFuIEF0dHJpYnV0ZSBuYW1lXG4gICAqIEBwYXJhbSBlbGVtZW50IGEgRE9NIG5vZGVcbiAgICovXG4gIGNvbnN0IF9yZW1vdmVBdHRyaWJ1dGUgPSBmdW5jdGlvbiBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGVsZW1lbnQpIHtcbiAgICB0cnkge1xuICAgICAgYXJyYXlQdXNoKERPTVB1cmlmeS5yZW1vdmVkLCB7XG4gICAgICAgIGF0dHJpYnV0ZTogZWxlbWVudC5nZXRBdHRyaWJ1dGVOb2RlKG5hbWUpLFxuICAgICAgICBmcm9tOiBlbGVtZW50XG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChfKSB7XG4gICAgICBhcnJheVB1c2goRE9NUHVyaWZ5LnJlbW92ZWQsIHtcbiAgICAgICAgYXR0cmlidXRlOiBudWxsLFxuICAgICAgICBmcm9tOiBlbGVtZW50XG4gICAgICB9KTtcbiAgICB9XG4gICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUobmFtZSk7XG4gICAgLy8gV2Ugdm9pZCBhdHRyaWJ1dGUgdmFsdWVzIGZvciB1bnJlbW92YWJsZSBcImlzXCIgYXR0cmlidXRlc1xuICAgIGlmIChuYW1lID09PSAnaXMnKSB7XG4gICAgICBpZiAoUkVUVVJOX0RPTSB8fCBSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgX2ZvcmNlUmVtb3ZlKGVsZW1lbnQpO1xuICAgICAgICB9IGNhdGNoIChfKSB7fVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZShuYW1lLCAnJyk7XG4gICAgICAgIH0gY2F0Y2ggKF8pIHt9XG4gICAgICB9XG4gICAgfVxuICB9O1xuICAvKipcbiAgICogX2luaXREb2N1bWVudFxuICAgKlxuICAgKiBAcGFyYW0gZGlydHkgLSBhIHN0cmluZyBvZiBkaXJ0eSBtYXJrdXBcbiAgICogQHJldHVybiBhIERPTSwgZmlsbGVkIHdpdGggdGhlIGRpcnR5IG1hcmt1cFxuICAgKi9cbiAgY29uc3QgX2luaXREb2N1bWVudCA9IGZ1bmN0aW9uIF9pbml0RG9jdW1lbnQoZGlydHkpIHtcbiAgICAvKiBDcmVhdGUgYSBIVE1MIGRvY3VtZW50ICovXG4gICAgbGV0IGRvYyA9IG51bGw7XG4gICAgbGV0IGxlYWRpbmdXaGl0ZXNwYWNlID0gbnVsbDtcbiAgICBpZiAoRk9SQ0VfQk9EWSkge1xuICAgICAgZGlydHkgPSAnPHJlbW92ZT48L3JlbW92ZT4nICsgZGlydHk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIElmIEZPUkNFX0JPRFkgaXNuJ3QgdXNlZCwgbGVhZGluZyB3aGl0ZXNwYWNlIG5lZWRzIHRvIGJlIHByZXNlcnZlZCBtYW51YWxseSAqL1xuICAgICAgY29uc3QgbWF0Y2hlcyA9IHN0cmluZ01hdGNoKGRpcnR5LCAvXltcXHJcXG5cXHQgXSsvKTtcbiAgICAgIGxlYWRpbmdXaGl0ZXNwYWNlID0gbWF0Y2hlcyAmJiBtYXRjaGVzWzBdO1xuICAgIH1cbiAgICBpZiAoUEFSU0VSX01FRElBX1RZUEUgPT09ICdhcHBsaWNhdGlvbi94aHRtbCt4bWwnICYmIE5BTUVTUEFDRSA9PT0gSFRNTF9OQU1FU1BBQ0UpIHtcbiAgICAgIC8vIFJvb3Qgb2YgWEhUTUwgZG9jIG11c3QgY29udGFpbiB4bWxucyBkZWNsYXJhdGlvbiAoc2VlIGh0dHBzOi8vd3d3LnczLm9yZy9UUi94aHRtbDEvbm9ybWF0aXZlLmh0bWwjc3RyaWN0KVxuICAgICAgZGlydHkgPSAnPGh0bWwgeG1sbnM9XCJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sXCI+PGhlYWQ+PC9oZWFkPjxib2R5PicgKyBkaXJ0eSArICc8L2JvZHk+PC9odG1sPic7XG4gICAgfVxuICAgIGNvbnN0IGRpcnR5UGF5bG9hZCA9IHRydXN0ZWRUeXBlc1BvbGljeSA/IHRydXN0ZWRUeXBlc1BvbGljeS5jcmVhdGVIVE1MKGRpcnR5KSA6IGRpcnR5O1xuICAgIC8qXG4gICAgICogVXNlIHRoZSBET01QYXJzZXIgQVBJIGJ5IGRlZmF1bHQsIGZhbGxiYWNrIGxhdGVyIGlmIG5lZWRzIGJlXG4gICAgICogRE9NUGFyc2VyIG5vdCB3b3JrIGZvciBzdmcgd2hlbiBoYXMgbXVsdGlwbGUgcm9vdCBlbGVtZW50LlxuICAgICAqL1xuICAgIGlmIChOQU1FU1BBQ0UgPT09IEhUTUxfTkFNRVNQQUNFKSB7XG4gICAgICB0cnkge1xuICAgICAgICBkb2MgPSBuZXcgRE9NUGFyc2VyKCkucGFyc2VGcm9tU3RyaW5nKGRpcnR5UGF5bG9hZCwgUEFSU0VSX01FRElBX1RZUEUpO1xuICAgICAgfSBjYXRjaCAoXykge31cbiAgICB9XG4gICAgLyogVXNlIGNyZWF0ZUhUTUxEb2N1bWVudCBpbiBjYXNlIERPTVBhcnNlciBpcyBub3QgYXZhaWxhYmxlICovXG4gICAgaWYgKCFkb2MgfHwgIWRvYy5kb2N1bWVudEVsZW1lbnQpIHtcbiAgICAgIGRvYyA9IGltcGxlbWVudGF0aW9uLmNyZWF0ZURvY3VtZW50KE5BTUVTUEFDRSwgJ3RlbXBsYXRlJywgbnVsbCk7XG4gICAgICB0cnkge1xuICAgICAgICBkb2MuZG9jdW1lbnRFbGVtZW50LmlubmVySFRNTCA9IElTX0VNUFRZX0lOUFVUID8gZW1wdHlIVE1MIDogZGlydHlQYXlsb2FkO1xuICAgICAgfSBjYXRjaCAoXykge1xuICAgICAgICAvLyBTeW50YXggZXJyb3IgaWYgZGlydHlQYXlsb2FkIGlzIGludmFsaWQgeG1sXG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IGJvZHkgPSBkb2MuYm9keSB8fCBkb2MuZG9jdW1lbnRFbGVtZW50O1xuICAgIGlmIChkaXJ0eSAmJiBsZWFkaW5nV2hpdGVzcGFjZSkge1xuICAgICAgYm9keS5pbnNlcnRCZWZvcmUoZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUobGVhZGluZ1doaXRlc3BhY2UpLCBib2R5LmNoaWxkTm9kZXNbMF0gfHwgbnVsbCk7XG4gICAgfVxuICAgIC8qIFdvcmsgb24gd2hvbGUgZG9jdW1lbnQgb3IganVzdCBpdHMgYm9keSAqL1xuICAgIGlmIChOQU1FU1BBQ0UgPT09IEhUTUxfTkFNRVNQQUNFKSB7XG4gICAgICByZXR1cm4gZ2V0RWxlbWVudHNCeVRhZ05hbWUuY2FsbChkb2MsIFdIT0xFX0RPQ1VNRU5UID8gJ2h0bWwnIDogJ2JvZHknKVswXTtcbiAgICB9XG4gICAgcmV0dXJuIFdIT0xFX0RPQ1VNRU5UID8gZG9jLmRvY3VtZW50RWxlbWVudCA6IGJvZHk7XG4gIH07XG4gIC8qKlxuICAgKiBDcmVhdGVzIGEgTm9kZUl0ZXJhdG9yIG9iamVjdCB0aGF0IHlvdSBjYW4gdXNlIHRvIHRyYXZlcnNlIGZpbHRlcmVkIGxpc3RzIG9mIG5vZGVzIG9yIGVsZW1lbnRzIGluIGEgZG9jdW1lbnQuXG4gICAqXG4gICAqIEBwYXJhbSByb290IFRoZSByb290IGVsZW1lbnQgb3Igbm9kZSB0byBzdGFydCB0cmF2ZXJzaW5nIG9uLlxuICAgKiBAcmV0dXJuIFRoZSBjcmVhdGVkIE5vZGVJdGVyYXRvclxuICAgKi9cbiAgY29uc3QgX2NyZWF0ZU5vZGVJdGVyYXRvciA9IGZ1bmN0aW9uIF9jcmVhdGVOb2RlSXRlcmF0b3Iocm9vdCkge1xuICAgIHJldHVybiBjcmVhdGVOb2RlSXRlcmF0b3IuY2FsbChyb290Lm93bmVyRG9jdW1lbnQgfHwgcm9vdCwgcm9vdCxcbiAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tYml0d2lzZVxuICAgIE5vZGVGaWx0ZXIuU0hPV19FTEVNRU5UIHwgTm9kZUZpbHRlci5TSE9XX0NPTU1FTlQgfCBOb2RlRmlsdGVyLlNIT1dfVEVYVCB8IE5vZGVGaWx0ZXIuU0hPV19QUk9DRVNTSU5HX0lOU1RSVUNUSU9OIHwgTm9kZUZpbHRlci5TSE9XX0NEQVRBX1NFQ1RJT04sIG51bGwpO1xuICB9O1xuICAvKipcbiAgICogX2lzQ2xvYmJlcmVkXG4gICAqXG4gICAqIEBwYXJhbSBlbGVtZW50IGVsZW1lbnQgdG8gY2hlY2sgZm9yIGNsb2JiZXJpbmcgYXR0YWNrc1xuICAgKiBAcmV0dXJuIHRydWUgaWYgY2xvYmJlcmVkLCBmYWxzZSBpZiBzYWZlXG4gICAqL1xuICBjb25zdCBfaXNDbG9iYmVyZWQgPSBmdW5jdGlvbiBfaXNDbG9iYmVyZWQoZWxlbWVudCkge1xuICAgIHJldHVybiBlbGVtZW50IGluc3RhbmNlb2YgSFRNTEZvcm1FbGVtZW50ICYmICh0eXBlb2YgZWxlbWVudC5ub2RlTmFtZSAhPT0gJ3N0cmluZycgfHwgdHlwZW9mIGVsZW1lbnQudGV4dENvbnRlbnQgIT09ICdzdHJpbmcnIHx8IHR5cGVvZiBlbGVtZW50LnJlbW92ZUNoaWxkICE9PSAnZnVuY3Rpb24nIHx8ICEoZWxlbWVudC5hdHRyaWJ1dGVzIGluc3RhbmNlb2YgTmFtZWROb2RlTWFwKSB8fCB0eXBlb2YgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUgIT09ICdmdW5jdGlvbicgfHwgdHlwZW9mIGVsZW1lbnQuc2V0QXR0cmlidXRlICE9PSAnZnVuY3Rpb24nIHx8IHR5cGVvZiBlbGVtZW50Lm5hbWVzcGFjZVVSSSAhPT0gJ3N0cmluZycgfHwgdHlwZW9mIGVsZW1lbnQuaW5zZXJ0QmVmb3JlICE9PSAnZnVuY3Rpb24nIHx8IHR5cGVvZiBlbGVtZW50Lmhhc0NoaWxkTm9kZXMgIT09ICdmdW5jdGlvbicpO1xuICB9O1xuICAvKipcbiAgICogQ2hlY2tzIHdoZXRoZXIgdGhlIGdpdmVuIG9iamVjdCBpcyBhIERPTSBub2RlLlxuICAgKlxuICAgKiBAcGFyYW0gdmFsdWUgb2JqZWN0IHRvIGNoZWNrIHdoZXRoZXIgaXQncyBhIERPTSBub2RlXG4gICAqIEByZXR1cm4gdHJ1ZSBpcyBvYmplY3QgaXMgYSBET00gbm9kZVxuICAgKi9cbiAgY29uc3QgX2lzTm9kZSA9IGZ1bmN0aW9uIF9pc05vZGUodmFsdWUpIHtcbiAgICByZXR1cm4gdHlwZW9mIE5vZGUgPT09ICdmdW5jdGlvbicgJiYgdmFsdWUgaW5zdGFuY2VvZiBOb2RlO1xuICB9O1xuICBmdW5jdGlvbiBfZXhlY3V0ZUhvb2tzKGhvb2tzLCBjdXJyZW50Tm9kZSwgZGF0YSkge1xuICAgIGFycmF5Rm9yRWFjaChob29rcywgaG9vayA9PiB7XG4gICAgICBob29rLmNhbGwoRE9NUHVyaWZ5LCBjdXJyZW50Tm9kZSwgZGF0YSwgQ09ORklHKTtcbiAgICB9KTtcbiAgfVxuICAvKipcbiAgICogX3Nhbml0aXplRWxlbWVudHNcbiAgICpcbiAgICogQHByb3RlY3Qgbm9kZU5hbWVcbiAgICogQHByb3RlY3QgdGV4dENvbnRlbnRcbiAgICogQHByb3RlY3QgcmVtb3ZlQ2hpbGRcbiAgICogQHBhcmFtIGN1cnJlbnROb2RlIHRvIGNoZWNrIGZvciBwZXJtaXNzaW9uIHRvIGV4aXN0XG4gICAqIEByZXR1cm4gdHJ1ZSBpZiBub2RlIHdhcyBraWxsZWQsIGZhbHNlIGlmIGxlZnQgYWxpdmVcbiAgICovXG4gIGNvbnN0IF9zYW5pdGl6ZUVsZW1lbnRzID0gZnVuY3Rpb24gX3Nhbml0aXplRWxlbWVudHMoY3VycmVudE5vZGUpIHtcbiAgICBsZXQgY29udGVudCA9IG51bGw7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYmVmb3JlU2FuaXRpemVFbGVtZW50cywgY3VycmVudE5vZGUsIG51bGwpO1xuICAgIC8qIENoZWNrIGlmIGVsZW1lbnQgaXMgY2xvYmJlcmVkIG9yIGNhbiBjbG9iYmVyICovXG4gICAgaWYgKF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogTm93IGxldCdzIGNoZWNrIHRoZSBlbGVtZW50J3MgdHlwZSBhbmQgbmFtZSAqL1xuICAgIGNvbnN0IHRhZ05hbWUgPSB0cmFuc2Zvcm1DYXNlRnVuYyhjdXJyZW50Tm9kZS5ub2RlTmFtZSk7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MudXBvblNhbml0aXplRWxlbWVudCwgY3VycmVudE5vZGUsIHtcbiAgICAgIHRhZ05hbWUsXG4gICAgICBhbGxvd2VkVGFnczogQUxMT1dFRF9UQUdTXG4gICAgfSk7XG4gICAgLyogRGV0ZWN0IG1YU1MgYXR0ZW1wdHMgYWJ1c2luZyBuYW1lc3BhY2UgY29uZnVzaW9uICovXG4gICAgaWYgKGN1cnJlbnROb2RlLmhhc0NoaWxkTm9kZXMoKSAmJiAhX2lzTm9kZShjdXJyZW50Tm9kZS5maXJzdEVsZW1lbnRDaGlsZCkgJiYgcmVnRXhwVGVzdCgvPFsvXFx3IV0vZywgY3VycmVudE5vZGUuaW5uZXJIVE1MKSAmJiByZWdFeHBUZXN0KC88Wy9cXHchXS9nLCBjdXJyZW50Tm9kZS50ZXh0Q29udGVudCkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogUmVtb3ZlIGFueSBvY2N1cnJlbmNlIG9mIHByb2Nlc3NpbmcgaW5zdHJ1Y3Rpb25zICovXG4gICAgaWYgKGN1cnJlbnROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUucHJvZ3Jlc3NpbmdJbnN0cnVjdGlvbikge1xuICAgICAgX2ZvcmNlUmVtb3ZlKGN1cnJlbnROb2RlKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvKiBSZW1vdmUgYW55IGtpbmQgb2YgcG9zc2libHkgaGFybWZ1bCBjb21tZW50cyAqL1xuICAgIGlmIChTQUZFX0ZPUl9YTUwgJiYgY3VycmVudE5vZGUubm9kZVR5cGUgPT09IE5PREVfVFlQRS5jb21tZW50ICYmIHJlZ0V4cFRlc3QoLzxbL1xcd10vZywgY3VycmVudE5vZGUuZGF0YSkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogUmVtb3ZlIGVsZW1lbnQgaWYgYW55dGhpbmcgZm9yYmlkcyBpdHMgcHJlc2VuY2UgKi9cbiAgICBpZiAoIUFMTE9XRURfVEFHU1t0YWdOYW1lXSB8fCBGT1JCSURfVEFHU1t0YWdOYW1lXSkge1xuICAgICAgLyogQ2hlY2sgaWYgd2UgaGF2ZSBhIGN1c3RvbSBlbGVtZW50IHRvIGhhbmRsZSAqL1xuICAgICAgaWYgKCFGT1JCSURfVEFHU1t0YWdOYW1lXSAmJiBfaXNCYXNpY0N1c3RvbUVsZW1lbnQodGFnTmFtZSkpIHtcbiAgICAgICAgaWYgKENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayBpbnN0YW5jZW9mIFJlZ0V4cCAmJiByZWdFeHBUZXN0KENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjaywgdGFnTmFtZSkpIHtcbiAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayBpbnN0YW5jZW9mIEZ1bmN0aW9uICYmIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayh0YWdOYW1lKSkge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLyogS2VlcCBjb250ZW50IGV4Y2VwdCBmb3IgYmFkLWxpc3RlZCBlbGVtZW50cyAqL1xuICAgICAgaWYgKEtFRVBfQ09OVEVOVCAmJiAhRk9SQklEX0NPTlRFTlRTW3RhZ05hbWVdKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBnZXRQYXJlbnROb2RlKGN1cnJlbnROb2RlKSB8fCBjdXJyZW50Tm9kZS5wYXJlbnROb2RlO1xuICAgICAgICBjb25zdCBjaGlsZE5vZGVzID0gZ2V0Q2hpbGROb2RlcyhjdXJyZW50Tm9kZSkgfHwgY3VycmVudE5vZGUuY2hpbGROb2RlcztcbiAgICAgICAgaWYgKGNoaWxkTm9kZXMgJiYgcGFyZW50Tm9kZSkge1xuICAgICAgICAgIGNvbnN0IGNoaWxkQ291bnQgPSBjaGlsZE5vZGVzLmxlbmd0aDtcbiAgICAgICAgICBmb3IgKGxldCBpID0gY2hpbGRDb3VudCAtIDE7IGkgPj0gMDsgLS1pKSB7XG4gICAgICAgICAgICBjb25zdCBjaGlsZENsb25lID0gY2xvbmVOb2RlKGNoaWxkTm9kZXNbaV0sIHRydWUpO1xuICAgICAgICAgICAgY2hpbGRDbG9uZS5fX3JlbW92YWxDb3VudCA9IChjdXJyZW50Tm9kZS5fX3JlbW92YWxDb3VudCB8fCAwKSArIDE7XG4gICAgICAgICAgICBwYXJlbnROb2RlLmluc2VydEJlZm9yZShjaGlsZENsb25lLCBnZXROZXh0U2libGluZyhjdXJyZW50Tm9kZSkpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgX2ZvcmNlUmVtb3ZlKGN1cnJlbnROb2RlKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvKiBDaGVjayB3aGV0aGVyIGVsZW1lbnQgaGFzIGEgdmFsaWQgbmFtZXNwYWNlICovXG4gICAgaWYgKGN1cnJlbnROb2RlIGluc3RhbmNlb2YgRWxlbWVudCAmJiAhX2NoZWNrVmFsaWROYW1lc3BhY2UoY3VycmVudE5vZGUpKSB7XG4gICAgICBfZm9yY2VSZW1vdmUoY3VycmVudE5vZGUpO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIC8qIE1ha2Ugc3VyZSB0aGF0IG9sZGVyIGJyb3dzZXJzIGRvbid0IGdldCBmYWxsYmFjay10YWcgbVhTUyAqL1xuICAgIGlmICgodGFnTmFtZSA9PT0gJ25vc2NyaXB0JyB8fCB0YWdOYW1lID09PSAnbm9lbWJlZCcgfHwgdGFnTmFtZSA9PT0gJ25vZnJhbWVzJykgJiYgcmVnRXhwVGVzdCgvPFxcL25vKHNjcmlwdHxlbWJlZHxmcmFtZXMpL2ksIGN1cnJlbnROb2RlLmlubmVySFRNTCkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogU2FuaXRpemUgZWxlbWVudCBjb250ZW50IHRvIGJlIHRlbXBsYXRlLXNhZmUgKi9cbiAgICBpZiAoU0FGRV9GT1JfVEVNUExBVEVTICYmIGN1cnJlbnROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUudGV4dCkge1xuICAgICAgLyogR2V0IHRoZSBlbGVtZW50J3MgdGV4dCBjb250ZW50ICovXG4gICAgICBjb250ZW50ID0gY3VycmVudE5vZGUudGV4dENvbnRlbnQ7XG4gICAgICBhcnJheUZvckVhY2goW01VU1RBQ0hFX0VYUFIsIEVSQl9FWFBSLCBUTVBMSVRfRVhQUl0sIGV4cHIgPT4ge1xuICAgICAgICBjb250ZW50ID0gc3RyaW5nUmVwbGFjZShjb250ZW50LCBleHByLCAnICcpO1xuICAgICAgfSk7XG4gICAgICBpZiAoY3VycmVudE5vZGUudGV4dENvbnRlbnQgIT09IGNvbnRlbnQpIHtcbiAgICAgICAgYXJyYXlQdXNoKERPTVB1cmlmeS5yZW1vdmVkLCB7XG4gICAgICAgICAgZWxlbWVudDogY3VycmVudE5vZGUuY2xvbmVOb2RlKClcbiAgICAgICAgfSk7XG4gICAgICAgIGN1cnJlbnROb2RlLnRleHRDb250ZW50ID0gY29udGVudDtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYWZ0ZXJTYW5pdGl6ZUVsZW1lbnRzLCBjdXJyZW50Tm9kZSwgbnVsbCk7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9O1xuICAvKipcbiAgICogX2lzVmFsaWRBdHRyaWJ1dGVcbiAgICpcbiAgICogQHBhcmFtIGxjVGFnIExvd2VyY2FzZSB0YWcgbmFtZSBvZiBjb250YWluaW5nIGVsZW1lbnQuXG4gICAqIEBwYXJhbSBsY05hbWUgTG93ZXJjYXNlIGF0dHJpYnV0ZSBuYW1lLlxuICAgKiBAcGFyYW0gdmFsdWUgQXR0cmlidXRlIHZhbHVlLlxuICAgKiBAcmV0dXJuIFJldHVybnMgdHJ1ZSBpZiBgdmFsdWVgIGlzIHZhbGlkLCBvdGhlcndpc2UgZmFsc2UuXG4gICAqL1xuICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgY29tcGxleGl0eVxuICBjb25zdCBfaXNWYWxpZEF0dHJpYnV0ZSA9IGZ1bmN0aW9uIF9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKSB7XG4gICAgLyogTWFrZSBzdXJlIGF0dHJpYnV0ZSBjYW5ub3QgY2xvYmJlciAqL1xuICAgIGlmIChTQU5JVElaRV9ET00gJiYgKGxjTmFtZSA9PT0gJ2lkJyB8fCBsY05hbWUgPT09ICduYW1lJykgJiYgKHZhbHVlIGluIGRvY3VtZW50IHx8IHZhbHVlIGluIGZvcm1FbGVtZW50KSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvKiBBbGxvdyB2YWxpZCBkYXRhLSogYXR0cmlidXRlczogQXQgbGVhc3Qgb25lIGNoYXJhY3RlciBhZnRlciBcIi1cIlxuICAgICAgICAoaHR0cHM6Ly9odG1sLnNwZWMud2hhdHdnLm9yZy9tdWx0aXBhZ2UvZG9tLmh0bWwjZW1iZWRkaW5nLWN1c3RvbS1ub24tdmlzaWJsZS1kYXRhLXdpdGgtdGhlLWRhdGEtKi1hdHRyaWJ1dGVzKVxuICAgICAgICBYTUwtY29tcGF0aWJsZSAoaHR0cHM6Ly9odG1sLnNwZWMud2hhdHdnLm9yZy9tdWx0aXBhZ2UvaW5mcmFzdHJ1Y3R1cmUuaHRtbCN4bWwtY29tcGF0aWJsZSBhbmQgaHR0cDovL3d3dy53My5vcmcvVFIveG1sLyNkMGU4MDQpXG4gICAgICAgIFdlIGRvbid0IG5lZWQgdG8gY2hlY2sgdGhlIHZhbHVlOyBpdCdzIGFsd2F5cyBVUkkgc2FmZS4gKi9cbiAgICBpZiAoQUxMT1dfREFUQV9BVFRSICYmICFGT1JCSURfQVRUUltsY05hbWVdICYmIHJlZ0V4cFRlc3QoREFUQV9BVFRSLCBsY05hbWUpKSA7IGVsc2UgaWYgKEFMTE9XX0FSSUFfQVRUUiAmJiByZWdFeHBUZXN0KEFSSUFfQVRUUiwgbGNOYW1lKSkgOyBlbHNlIGlmICghQUxMT1dFRF9BVFRSW2xjTmFtZV0gfHwgRk9SQklEX0FUVFJbbGNOYW1lXSkge1xuICAgICAgaWYgKFxuICAgICAgLy8gRmlyc3QgY29uZGl0aW9uIGRvZXMgYSB2ZXJ5IGJhc2ljIGNoZWNrIGlmIGEpIGl0J3MgYmFzaWNhbGx5IGEgdmFsaWQgY3VzdG9tIGVsZW1lbnQgdGFnbmFtZSBBTkRcbiAgICAgIC8vIGIpIGlmIHRoZSB0YWdOYW1lIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcudGFnTmFtZUNoZWNrXG4gICAgICAvLyBhbmQgYykgaWYgdGhlIGF0dHJpYnV0ZSBuYW1lIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrXG4gICAgICBfaXNCYXNpY0N1c3RvbUVsZW1lbnQobGNUYWcpICYmIChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBSZWdFeHAgJiYgcmVnRXhwVGVzdChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2ssIGxjVGFnKSB8fCBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBGdW5jdGlvbiAmJiBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sobGNUYWcpKSAmJiAoQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrIGluc3RhbmNlb2YgUmVnRXhwICYmIHJlZ0V4cFRlc3QoQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrLCBsY05hbWUpIHx8IENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayBpbnN0YW5jZW9mIEZ1bmN0aW9uICYmIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayhsY05hbWUpKSB8fFxuICAgICAgLy8gQWx0ZXJuYXRpdmUsIHNlY29uZCBjb25kaXRpb24gY2hlY2tzIGlmIGl0J3MgYW4gYGlzYC1hdHRyaWJ1dGUsIEFORFxuICAgICAgLy8gdGhlIHZhbHVlIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcudGFnTmFtZUNoZWNrXG4gICAgICBsY05hbWUgPT09ICdpcycgJiYgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYWxsb3dDdXN0b21pemVkQnVpbHRJbkVsZW1lbnRzICYmIChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBSZWdFeHAgJiYgcmVnRXhwVGVzdChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2ssIHZhbHVlKSB8fCBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBGdW5jdGlvbiAmJiBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sodmFsdWUpKSkgOyBlbHNlIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgLyogQ2hlY2sgdmFsdWUgaXMgc2FmZS4gRmlyc3QsIGlzIGF0dHIgaW5lcnQ/IElmIHNvLCBpcyBzYWZlICovXG4gICAgfSBlbHNlIGlmIChVUklfU0FGRV9BVFRSSUJVVEVTW2xjTmFtZV0pIDsgZWxzZSBpZiAocmVnRXhwVGVzdChJU19BTExPV0VEX1VSSSQxLCBzdHJpbmdSZXBsYWNlKHZhbHVlLCBBVFRSX1dISVRFU1BBQ0UsICcnKSkpIDsgZWxzZSBpZiAoKGxjTmFtZSA9PT0gJ3NyYycgfHwgbGNOYW1lID09PSAneGxpbms6aHJlZicgfHwgbGNOYW1lID09PSAnaHJlZicpICYmIGxjVGFnICE9PSAnc2NyaXB0JyAmJiBzdHJpbmdJbmRleE9mKHZhbHVlLCAnZGF0YTonKSA9PT0gMCAmJiBEQVRBX1VSSV9UQUdTW2xjVGFnXSkgOyBlbHNlIGlmIChBTExPV19VTktOT1dOX1BST1RPQ09MUyAmJiAhcmVnRXhwVGVzdChJU19TQ1JJUFRfT1JfREFUQSwgc3RyaW5nUmVwbGFjZSh2YWx1ZSwgQVRUUl9XSElURVNQQUNFLCAnJykpKSA7IGVsc2UgaWYgKHZhbHVlKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBlbHNlIDtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfTtcbiAgLyoqXG4gICAqIF9pc0Jhc2ljQ3VzdG9tRWxlbWVudFxuICAgKiBjaGVja3MgaWYgYXQgbGVhc3Qgb25lIGRhc2ggaXMgaW5jbHVkZWQgaW4gdGFnTmFtZSwgYW5kIGl0J3Mgbm90IHRoZSBmaXJzdCBjaGFyXG4gICAqIGZvciBtb3JlIHNvcGhpc3RpY2F0ZWQgY2hlY2tpbmcgc2VlIGh0dHBzOi8vZ2l0aHViLmNvbS9zaW5kcmVzb3JodXMvdmFsaWRhdGUtZWxlbWVudC1uYW1lXG4gICAqXG4gICAqIEBwYXJhbSB0YWdOYW1lIG5hbWUgb2YgdGhlIHRhZyBvZiB0aGUgbm9kZSB0byBzYW5pdGl6ZVxuICAgKiBAcmV0dXJucyBSZXR1cm5zIHRydWUgaWYgdGhlIHRhZyBuYW1lIG1lZXRzIHRoZSBiYXNpYyBjcml0ZXJpYSBmb3IgYSBjdXN0b20gZWxlbWVudCwgb3RoZXJ3aXNlIGZhbHNlLlxuICAgKi9cbiAgY29uc3QgX2lzQmFzaWNDdXN0b21FbGVtZW50ID0gZnVuY3Rpb24gX2lzQmFzaWNDdXN0b21FbGVtZW50KHRhZ05hbWUpIHtcbiAgICByZXR1cm4gdGFnTmFtZSAhPT0gJ2Fubm90YXRpb24teG1sJyAmJiBzdHJpbmdNYXRjaCh0YWdOYW1lLCBDVVNUT01fRUxFTUVOVCk7XG4gIH07XG4gIC8qKlxuICAgKiBfc2FuaXRpemVBdHRyaWJ1dGVzXG4gICAqXG4gICAqIEBwcm90ZWN0IGF0dHJpYnV0ZXNcbiAgICogQHByb3RlY3Qgbm9kZU5hbWVcbiAgICogQHByb3RlY3QgcmVtb3ZlQXR0cmlidXRlXG4gICAqIEBwcm90ZWN0IHNldEF0dHJpYnV0ZVxuICAgKlxuICAgKiBAcGFyYW0gY3VycmVudE5vZGUgdG8gc2FuaXRpemVcbiAgICovXG4gIGNvbnN0IF9zYW5pdGl6ZUF0dHJpYnV0ZXMgPSBmdW5jdGlvbiBfc2FuaXRpemVBdHRyaWJ1dGVzKGN1cnJlbnROb2RlKSB7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYmVmb3JlU2FuaXRpemVBdHRyaWJ1dGVzLCBjdXJyZW50Tm9kZSwgbnVsbCk7XG4gICAgY29uc3Qge1xuICAgICAgYXR0cmlidXRlc1xuICAgIH0gPSBjdXJyZW50Tm9kZTtcbiAgICAvKiBDaGVjayBpZiB3ZSBoYXZlIGF0dHJpYnV0ZXM7IGlmIG5vdCB3ZSBtaWdodCBoYXZlIGEgdGV4dCBub2RlICovXG4gICAgaWYgKCFhdHRyaWJ1dGVzIHx8IF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaG9va0V2ZW50ID0ge1xuICAgICAgYXR0ck5hbWU6ICcnLFxuICAgICAgYXR0clZhbHVlOiAnJyxcbiAgICAgIGtlZXBBdHRyOiB0cnVlLFxuICAgICAgYWxsb3dlZEF0dHJpYnV0ZXM6IEFMTE9XRURfQVRUUixcbiAgICAgIGZvcmNlS2VlcEF0dHI6IHVuZGVmaW5lZFxuICAgIH07XG4gICAgbGV0IGwgPSBhdHRyaWJ1dGVzLmxlbmd0aDtcbiAgICAvKiBHbyBiYWNrd2FyZHMgb3ZlciBhbGwgYXR0cmlidXRlczsgc2FmZWx5IHJlbW92ZSBiYWQgb25lcyAqL1xuICAgIHdoaWxlIChsLS0pIHtcbiAgICAgIGNvbnN0IGF0dHIgPSBhdHRyaWJ1dGVzW2xdO1xuICAgICAgY29uc3Qge1xuICAgICAgICBuYW1lLFxuICAgICAgICBuYW1lc3BhY2VVUkksXG4gICAgICAgIHZhbHVlOiBhdHRyVmFsdWVcbiAgICAgIH0gPSBhdHRyO1xuICAgICAgY29uc3QgbGNOYW1lID0gdHJhbnNmb3JtQ2FzZUZ1bmMobmFtZSk7XG4gICAgICBsZXQgdmFsdWUgPSBuYW1lID09PSAndmFsdWUnID8gYXR0clZhbHVlIDogc3RyaW5nVHJpbShhdHRyVmFsdWUpO1xuICAgICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgICAgaG9va0V2ZW50LmF0dHJOYW1lID0gbGNOYW1lO1xuICAgICAgaG9va0V2ZW50LmF0dHJWYWx1ZSA9IHZhbHVlO1xuICAgICAgaG9va0V2ZW50LmtlZXBBdHRyID0gdHJ1ZTtcbiAgICAgIGhvb2tFdmVudC5mb3JjZUtlZXBBdHRyID0gdW5kZWZpbmVkOyAvLyBBbGxvd3MgZGV2ZWxvcGVycyB0byBzZWUgdGhpcyBpcyBhIHByb3BlcnR5IHRoZXkgY2FuIHNldFxuICAgICAgX2V4ZWN1dGVIb29rcyhob29rcy51cG9uU2FuaXRpemVBdHRyaWJ1dGUsIGN1cnJlbnROb2RlLCBob29rRXZlbnQpO1xuICAgICAgdmFsdWUgPSBob29rRXZlbnQuYXR0clZhbHVlO1xuICAgICAgLyogRnVsbCBET00gQ2xvYmJlcmluZyBwcm90ZWN0aW9uIHZpYSBuYW1lc3BhY2UgaXNvbGF0aW9uLFxuICAgICAgICogUHJlZml4IGlkIGFuZCBuYW1lIGF0dHJpYnV0ZXMgd2l0aCBgdXNlci1jb250ZW50LWBcbiAgICAgICAqL1xuICAgICAgaWYgKFNBTklUSVpFX05BTUVEX1BST1BTICYmIChsY05hbWUgPT09ICdpZCcgfHwgbGNOYW1lID09PSAnbmFtZScpKSB7XG4gICAgICAgIC8vIFJlbW92ZSB0aGUgYXR0cmlidXRlIHdpdGggdGhpcyB2YWx1ZVxuICAgICAgICBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGN1cnJlbnROb2RlKTtcbiAgICAgICAgLy8gUHJlZml4IHRoZSB2YWx1ZSBhbmQgbGF0ZXIgcmUtY3JlYXRlIHRoZSBhdHRyaWJ1dGUgd2l0aCB0aGUgc2FuaXRpemVkIHZhbHVlXG4gICAgICAgIHZhbHVlID0gU0FOSVRJWkVfTkFNRURfUFJPUFNfUFJFRklYICsgdmFsdWU7XG4gICAgICB9XG4gICAgICAvKiBXb3JrIGFyb3VuZCBhIHNlY3VyaXR5IGlzc3VlIHdpdGggY29tbWVudHMgaW5zaWRlIGF0dHJpYnV0ZXMgKi9cbiAgICAgIGlmIChTQUZFX0ZPUl9YTUwgJiYgcmVnRXhwVGVzdCgvKCgtLSE/fF0pPil8PFxcLyhzdHlsZXx0aXRsZSkvaSwgdmFsdWUpKSB7XG4gICAgICAgIF9yZW1vdmVBdHRyaWJ1dGUobmFtZSwgY3VycmVudE5vZGUpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIC8qIERpZCB0aGUgaG9va3MgYXBwcm92ZSBvZiB0aGUgYXR0cmlidXRlPyAqL1xuICAgICAgaWYgKGhvb2tFdmVudC5mb3JjZUtlZXBBdHRyKSB7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgLyogUmVtb3ZlIGF0dHJpYnV0ZSAqL1xuICAgICAgX3JlbW92ZUF0dHJpYnV0ZShuYW1lLCBjdXJyZW50Tm9kZSk7XG4gICAgICAvKiBEaWQgdGhlIGhvb2tzIGFwcHJvdmUgb2YgdGhlIGF0dHJpYnV0ZT8gKi9cbiAgICAgIGlmICghaG9va0V2ZW50LmtlZXBBdHRyKSB7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgLyogV29yayBhcm91bmQgYSBzZWN1cml0eSBpc3N1ZSBpbiBqUXVlcnkgMy4wICovXG4gICAgICBpZiAoIUFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiAmJiByZWdFeHBUZXN0KC9cXC8+L2ksIHZhbHVlKSkge1xuICAgICAgICBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGN1cnJlbnROb2RlKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICAvKiBTYW5pdGl6ZSBhdHRyaWJ1dGUgY29udGVudCB0byBiZSB0ZW1wbGF0ZS1zYWZlICovXG4gICAgICBpZiAoU0FGRV9GT1JfVEVNUExBVEVTKSB7XG4gICAgICAgIGFycmF5Rm9yRWFjaChbTVVTVEFDSEVfRVhQUiwgRVJCX0VYUFIsIFRNUExJVF9FWFBSXSwgZXhwciA9PiB7XG4gICAgICAgICAgdmFsdWUgPSBzdHJpbmdSZXBsYWNlKHZhbHVlLCBleHByLCAnICcpO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICAgIC8qIElzIGB2YWx1ZWAgdmFsaWQgZm9yIHRoaXMgYXR0cmlidXRlPyAqL1xuICAgICAgY29uc3QgbGNUYWcgPSB0cmFuc2Zvcm1DYXNlRnVuYyhjdXJyZW50Tm9kZS5ub2RlTmFtZSk7XG4gICAgICBpZiAoIV9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIC8qIEhhbmRsZSBhdHRyaWJ1dGVzIHRoYXQgcmVxdWlyZSBUcnVzdGVkIFR5cGVzICovXG4gICAgICBpZiAodHJ1c3RlZFR5cGVzUG9saWN5ICYmIHR5cGVvZiB0cnVzdGVkVHlwZXMgPT09ICdvYmplY3QnICYmIHR5cGVvZiB0cnVzdGVkVHlwZXMuZ2V0QXR0cmlidXRlVHlwZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBpZiAobmFtZXNwYWNlVVJJKSA7IGVsc2Uge1xuICAgICAgICAgIHN3aXRjaCAodHJ1c3RlZFR5cGVzLmdldEF0dHJpYnV0ZVR5cGUobGNUYWcsIGxjTmFtZSkpIHtcbiAgICAgICAgICAgIGNhc2UgJ1RydXN0ZWRIVE1MJzpcbiAgICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIHZhbHVlID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwodmFsdWUpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICBjYXNlICdUcnVzdGVkU2NyaXB0VVJMJzpcbiAgICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIHZhbHVlID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZVNjcmlwdFVSTCh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8qIEhhbmRsZSBpbnZhbGlkIGRhdGEtKiBhdHRyaWJ1dGUgc2V0IGJ5IHRyeS1jYXRjaGluZyBpdCAqL1xuICAgICAgdHJ5IHtcbiAgICAgICAgaWYgKG5hbWVzcGFjZVVSSSkge1xuICAgICAgICAgIGN1cnJlbnROb2RlLnNldEF0dHJpYnV0ZU5TKG5hbWVzcGFjZVVSSSwgbmFtZSwgdmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8qIEZhbGxiYWNrIHRvIHNldEF0dHJpYnV0ZSgpIGZvciBicm93c2VyLXVucmVjb2duaXplZCBuYW1lc3BhY2VzIGUuZy4gXCJ4LXNjaGVtYVwiLiAqL1xuICAgICAgICAgIGN1cnJlbnROb2RlLnNldEF0dHJpYnV0ZShuYW1lLCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgICAgICBfZm9yY2VSZW1vdmUoY3VycmVudE5vZGUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGFycmF5UG9wKERPTVB1cmlmeS5yZW1vdmVkKTtcbiAgICAgICAgfVxuICAgICAgfSBjYXRjaCAoXykge31cbiAgICB9XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYWZ0ZXJTYW5pdGl6ZUF0dHJpYnV0ZXMsIGN1cnJlbnROb2RlLCBudWxsKTtcbiAgfTtcbiAgLyoqXG4gICAqIF9zYW5pdGl6ZVNoYWRvd0RPTVxuICAgKlxuICAgKiBAcGFyYW0gZnJhZ21lbnQgdG8gaXRlcmF0ZSBvdmVyIHJlY3Vyc2l2ZWx5XG4gICAqL1xuICBjb25zdCBfc2FuaXRpemVTaGFkb3dET00gPSBmdW5jdGlvbiBfc2FuaXRpemVTaGFkb3dET00oZnJhZ21lbnQpIHtcbiAgICBsZXQgc2hhZG93Tm9kZSA9IG51bGw7XG4gICAgY29uc3Qgc2hhZG93SXRlcmF0b3IgPSBfY3JlYXRlTm9kZUl0ZXJhdG9yKGZyYWdtZW50KTtcbiAgICAvKiBFeGVjdXRlIGEgaG9vayBpZiBwcmVzZW50ICovXG4gICAgX2V4ZWN1dGVIb29rcyhob29rcy5iZWZvcmVTYW5pdGl6ZVNoYWRvd0RPTSwgZnJhZ21lbnQsIG51bGwpO1xuICAgIHdoaWxlIChzaGFkb3dOb2RlID0gc2hhZG93SXRlcmF0b3IubmV4dE5vZGUoKSkge1xuICAgICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgICAgX2V4ZWN1dGVIb29rcyhob29rcy51cG9uU2FuaXRpemVTaGFkb3dOb2RlLCBzaGFkb3dOb2RlLCBudWxsKTtcbiAgICAgIC8qIFNhbml0aXplIHRhZ3MgYW5kIGVsZW1lbnRzICovXG4gICAgICBfc2FuaXRpemVFbGVtZW50cyhzaGFkb3dOb2RlKTtcbiAgICAgIC8qIENoZWNrIGF0dHJpYnV0ZXMgbmV4dCAqL1xuICAgICAgX3Nhbml0aXplQXR0cmlidXRlcyhzaGFkb3dOb2RlKTtcbiAgICAgIC8qIERlZXAgc2hhZG93IERPTSBkZXRlY3RlZCAqL1xuICAgICAgaWYgKHNoYWRvd05vZGUuY29udGVudCBpbnN0YW5jZW9mIERvY3VtZW50RnJhZ21lbnQpIHtcbiAgICAgICAgX3Nhbml0aXplU2hhZG93RE9NKHNoYWRvd05vZGUuY29udGVudCk7XG4gICAgICB9XG4gICAgfVxuICAgIC8qIEV4ZWN1dGUgYSBob29rIGlmIHByZXNlbnQgKi9cbiAgICBfZXhlY3V0ZUhvb2tzKGhvb2tzLmFmdGVyU2FuaXRpemVTaGFkb3dET00sIGZyYWdtZW50LCBudWxsKTtcbiAgfTtcbiAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIGNvbXBsZXhpdHlcbiAgRE9NUHVyaWZ5LnNhbml0aXplID0gZnVuY3Rpb24gKGRpcnR5KSB7XG4gICAgbGV0IGNmZyA9IGFyZ3VtZW50cy5sZW5ndGggPiAxICYmIGFyZ3VtZW50c1sxXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzFdIDoge307XG4gICAgbGV0IGJvZHkgPSBudWxsO1xuICAgIGxldCBpbXBvcnRlZE5vZGUgPSBudWxsO1xuICAgIGxldCBjdXJyZW50Tm9kZSA9IG51bGw7XG4gICAgbGV0IHJldHVybk5vZGUgPSBudWxsO1xuICAgIC8qIE1ha2Ugc3VyZSB3ZSBoYXZlIGEgc3RyaW5nIHRvIHNhbml0aXplLlxuICAgICAgRE8gTk9UIHJldHVybiBlYXJseSwgYXMgdGhpcyB3aWxsIHJldHVybiB0aGUgd3JvbmcgdHlwZSBpZlxuICAgICAgdGhlIHVzZXIgaGFzIHJlcXVlc3RlZCBhIERPTSBvYmplY3QgcmF0aGVyIHRoYW4gYSBzdHJpbmcgKi9cbiAgICBJU19FTVBUWV9JTlBVVCA9ICFkaXJ0eTtcbiAgICBpZiAoSVNfRU1QVFlfSU5QVVQpIHtcbiAgICAgIGRpcnR5ID0gJzwhLS0+JztcbiAgICB9XG4gICAgLyogU3RyaW5naWZ5LCBpbiBjYXNlIGRpcnR5IGlzIGFuIG9iamVjdCAqL1xuICAgIGlmICh0eXBlb2YgZGlydHkgIT09ICdzdHJpbmcnICYmICFfaXNOb2RlKGRpcnR5KSkge1xuICAgICAgaWYgKHR5cGVvZiBkaXJ0eS50b1N0cmluZyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBkaXJ0eSA9IGRpcnR5LnRvU3RyaW5nKCk7XG4gICAgICAgIGlmICh0eXBlb2YgZGlydHkgIT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgdGhyb3cgdHlwZUVycm9yQ3JlYXRlKCdkaXJ0eSBpcyBub3QgYSBzdHJpbmcsIGFib3J0aW5nJyk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRocm93IHR5cGVFcnJvckNyZWF0ZSgndG9TdHJpbmcgaXMgbm90IGEgZnVuY3Rpb24nKTtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogUmV0dXJuIGRpcnR5IEhUTUwgaWYgRE9NUHVyaWZ5IGNhbm5vdCBydW4gKi9cbiAgICBpZiAoIURPTVB1cmlmeS5pc1N1cHBvcnRlZCkge1xuICAgICAgcmV0dXJuIGRpcnR5O1xuICAgIH1cbiAgICAvKiBBc3NpZ24gY29uZmlnIHZhcnMgKi9cbiAgICBpZiAoIVNFVF9DT05GSUcpIHtcbiAgICAgIF9wYXJzZUNvbmZpZyhjZmcpO1xuICAgIH1cbiAgICAvKiBDbGVhbiB1cCByZW1vdmVkIGVsZW1lbnRzICovXG4gICAgRE9NUHVyaWZ5LnJlbW92ZWQgPSBbXTtcbiAgICAvKiBDaGVjayBpZiBkaXJ0eSBpcyBjb3JyZWN0bHkgdHlwZWQgZm9yIElOX1BMQUNFICovXG4gICAgaWYgKHR5cGVvZiBkaXJ0eSA9PT0gJ3N0cmluZycpIHtcbiAgICAgIElOX1BMQUNFID0gZmFsc2U7XG4gICAgfVxuICAgIGlmIChJTl9QTEFDRSkge1xuICAgICAgLyogRG8gc29tZSBlYXJseSBwcmUtc2FuaXRpemF0aW9uIHRvIGF2b2lkIHVuc2FmZSByb290IG5vZGVzICovXG4gICAgICBpZiAoZGlydHkubm9kZU5hbWUpIHtcbiAgICAgICAgY29uc3QgdGFnTmFtZSA9IHRyYW5zZm9ybUNhc2VGdW5jKGRpcnR5Lm5vZGVOYW1lKTtcbiAgICAgICAgaWYgKCFBTExPV0VEX1RBR1NbdGFnTmFtZV0gfHwgRk9SQklEX1RBR1NbdGFnTmFtZV0pIHtcbiAgICAgICAgICB0aHJvdyB0eXBlRXJyb3JDcmVhdGUoJ3Jvb3Qgbm9kZSBpcyBmb3JiaWRkZW4gYW5kIGNhbm5vdCBiZSBzYW5pdGl6ZWQgaW4tcGxhY2UnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZGlydHkgaW5zdGFuY2VvZiBOb2RlKSB7XG4gICAgICAvKiBJZiBkaXJ0eSBpcyBhIERPTSBlbGVtZW50LCBhcHBlbmQgdG8gYW4gZW1wdHkgZG9jdW1lbnQgdG8gYXZvaWRcbiAgICAgICAgIGVsZW1lbnRzIGJlaW5nIHN0cmlwcGVkIGJ5IHRoZSBwYXJzZXIgKi9cbiAgICAgIGJvZHkgPSBfaW5pdERvY3VtZW50KCc8IS0tLS0+Jyk7XG4gICAgICBpbXBvcnRlZE5vZGUgPSBib2R5Lm93bmVyRG9jdW1lbnQuaW1wb3J0Tm9kZShkaXJ0eSwgdHJ1ZSk7XG4gICAgICBpZiAoaW1wb3J0ZWROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUuZWxlbWVudCAmJiBpbXBvcnRlZE5vZGUubm9kZU5hbWUgPT09ICdCT0RZJykge1xuICAgICAgICAvKiBOb2RlIGlzIGFscmVhZHkgYSBib2R5LCB1c2UgYXMgaXMgKi9cbiAgICAgICAgYm9keSA9IGltcG9ydGVkTm9kZTtcbiAgICAgIH0gZWxzZSBpZiAoaW1wb3J0ZWROb2RlLm5vZGVOYW1lID09PSAnSFRNTCcpIHtcbiAgICAgICAgYm9keSA9IGltcG9ydGVkTm9kZTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSB1bmljb3JuL3ByZWZlci1kb20tbm9kZS1hcHBlbmRcbiAgICAgICAgYm9keS5hcHBlbmRDaGlsZChpbXBvcnRlZE5vZGUpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvKiBFeGl0IGRpcmVjdGx5IGlmIHdlIGhhdmUgbm90aGluZyB0byBkbyAqL1xuICAgICAgaWYgKCFSRVRVUk5fRE9NICYmICFTQUZFX0ZPUl9URU1QTEFURVMgJiYgIVdIT0xFX0RPQ1VNRU5UICYmXG4gICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItaW5jbHVkZXNcbiAgICAgIGRpcnR5LmluZGV4T2YoJzwnKSA9PT0gLTEpIHtcbiAgICAgICAgcmV0dXJuIHRydXN0ZWRUeXBlc1BvbGljeSAmJiBSRVRVUk5fVFJVU1RFRF9UWVBFID8gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwoZGlydHkpIDogZGlydHk7XG4gICAgICB9XG4gICAgICAvKiBJbml0aWFsaXplIHRoZSBkb2N1bWVudCB0byB3b3JrIG9uICovXG4gICAgICBib2R5ID0gX2luaXREb2N1bWVudChkaXJ0eSk7XG4gICAgICAvKiBDaGVjayB3ZSBoYXZlIGEgRE9NIG5vZGUgZnJvbSB0aGUgZGF0YSAqL1xuICAgICAgaWYgKCFib2R5KSB7XG4gICAgICAgIHJldHVybiBSRVRVUk5fRE9NID8gbnVsbCA6IFJFVFVSTl9UUlVTVEVEX1RZUEUgPyBlbXB0eUhUTUwgOiAnJztcbiAgICAgIH1cbiAgICB9XG4gICAgLyogUmVtb3ZlIGZpcnN0IGVsZW1lbnQgbm9kZSAob3VycykgaWYgRk9SQ0VfQk9EWSBpcyBzZXQgKi9cbiAgICBpZiAoYm9keSAmJiBGT1JDRV9CT0RZKSB7XG4gICAgICBfZm9yY2VSZW1vdmUoYm9keS5maXJzdENoaWxkKTtcbiAgICB9XG4gICAgLyogR2V0IG5vZGUgaXRlcmF0b3IgKi9cbiAgICBjb25zdCBub2RlSXRlcmF0b3IgPSBfY3JlYXRlTm9kZUl0ZXJhdG9yKElOX1BMQUNFID8gZGlydHkgOiBib2R5KTtcbiAgICAvKiBOb3cgc3RhcnQgaXRlcmF0aW5nIG92ZXIgdGhlIGNyZWF0ZWQgZG9jdW1lbnQgKi9cbiAgICB3aGlsZSAoY3VycmVudE5vZGUgPSBub2RlSXRlcmF0b3IubmV4dE5vZGUoKSkge1xuICAgICAgLyogU2FuaXRpemUgdGFncyBhbmQgZWxlbWVudHMgKi9cbiAgICAgIF9zYW5pdGl6ZUVsZW1lbnRzKGN1cnJlbnROb2RlKTtcbiAgICAgIC8qIENoZWNrIGF0dHJpYnV0ZXMgbmV4dCAqL1xuICAgICAgX3Nhbml0aXplQXR0cmlidXRlcyhjdXJyZW50Tm9kZSk7XG4gICAgICAvKiBTaGFkb3cgRE9NIGRldGVjdGVkLCBzYW5pdGl6ZSBpdCAqL1xuICAgICAgaWYgKGN1cnJlbnROb2RlLmNvbnRlbnQgaW5zdGFuY2VvZiBEb2N1bWVudEZyYWdtZW50KSB7XG4gICAgICAgIF9zYW5pdGl6ZVNoYWRvd0RPTShjdXJyZW50Tm9kZS5jb250ZW50KTtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogSWYgd2Ugc2FuaXRpemVkIGBkaXJ0eWAgaW4tcGxhY2UsIHJldHVybiBpdC4gKi9cbiAgICBpZiAoSU5fUExBQ0UpIHtcbiAgICAgIHJldHVybiBkaXJ0eTtcbiAgICB9XG4gICAgLyogUmV0dXJuIHNhbml0aXplZCBzdHJpbmcgb3IgRE9NICovXG4gICAgaWYgKFJFVFVSTl9ET00pIHtcbiAgICAgIGlmIChSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICAgIHJldHVybk5vZGUgPSBjcmVhdGVEb2N1bWVudEZyYWdtZW50LmNhbGwoYm9keS5vd25lckRvY3VtZW50KTtcbiAgICAgICAgd2hpbGUgKGJvZHkuZmlyc3RDaGlsZCkge1xuICAgICAgICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSB1bmljb3JuL3ByZWZlci1kb20tbm9kZS1hcHBlbmRcbiAgICAgICAgICByZXR1cm5Ob2RlLmFwcGVuZENoaWxkKGJvZHkuZmlyc3RDaGlsZCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHJldHVybk5vZGUgPSBib2R5O1xuICAgICAgfVxuICAgICAgaWYgKEFMTE9XRURfQVRUUi5zaGFkb3dyb290IHx8IEFMTE9XRURfQVRUUi5zaGFkb3dyb290bW9kZSkge1xuICAgICAgICAvKlxuICAgICAgICAgIEFkb3B0Tm9kZSgpIGlzIG5vdCB1c2VkIGJlY2F1c2UgaW50ZXJuYWwgc3RhdGUgaXMgbm90IHJlc2V0XG4gICAgICAgICAgKGUuZy4gdGhlIHBhc3QgbmFtZXMgbWFwIG9mIGEgSFRNTEZvcm1FbGVtZW50KSwgdGhpcyBpcyBzYWZlXG4gICAgICAgICAgaW4gdGhlb3J5IGJ1dCB3ZSB3b3VsZCByYXRoZXIgbm90IHJpc2sgYW5vdGhlciBhdHRhY2sgdmVjdG9yLlxuICAgICAgICAgIFRoZSBzdGF0ZSB0aGF0IGlzIGNsb25lZCBieSBpbXBvcnROb2RlKCkgaXMgZXhwbGljaXRseSBkZWZpbmVkXG4gICAgICAgICAgYnkgdGhlIHNwZWNzLlxuICAgICAgICAqL1xuICAgICAgICByZXR1cm5Ob2RlID0gaW1wb3J0Tm9kZS5jYWxsKG9yaWdpbmFsRG9jdW1lbnQsIHJldHVybk5vZGUsIHRydWUpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHJldHVybk5vZGU7XG4gICAgfVxuICAgIGxldCBzZXJpYWxpemVkSFRNTCA9IFdIT0xFX0RPQ1VNRU5UID8gYm9keS5vdXRlckhUTUwgOiBib2R5LmlubmVySFRNTDtcbiAgICAvKiBTZXJpYWxpemUgZG9jdHlwZSBpZiBhbGxvd2VkICovXG4gICAgaWYgKFdIT0xFX0RPQ1VNRU5UICYmIEFMTE9XRURfVEFHU1snIWRvY3R5cGUnXSAmJiBib2R5Lm93bmVyRG9jdW1lbnQgJiYgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUgJiYgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSAmJiByZWdFeHBUZXN0KERPQ1RZUEVfTkFNRSwgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSkpIHtcbiAgICAgIHNlcmlhbGl6ZWRIVE1MID0gJzwhRE9DVFlQRSAnICsgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSArICc+XFxuJyArIHNlcmlhbGl6ZWRIVE1MO1xuICAgIH1cbiAgICAvKiBTYW5pdGl6ZSBmaW5hbCBzdHJpbmcgdGVtcGxhdGUtc2FmZSAqL1xuICAgIGlmIChTQUZFX0ZPUl9URU1QTEFURVMpIHtcbiAgICAgIGFycmF5Rm9yRWFjaChbTVVTVEFDSEVfRVhQUiwgRVJCX0VYUFIsIFRNUExJVF9FWFBSXSwgZXhwciA9PiB7XG4gICAgICAgIHNlcmlhbGl6ZWRIVE1MID0gc3RyaW5nUmVwbGFjZShzZXJpYWxpemVkSFRNTCwgZXhwciwgJyAnKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICByZXR1cm4gdHJ1c3RlZFR5cGVzUG9saWN5ICYmIFJFVFVSTl9UUlVTVEVEX1RZUEUgPyB0cnVzdGVkVHlwZXNQb2xpY3kuY3JlYXRlSFRNTChzZXJpYWxpemVkSFRNTCkgOiBzZXJpYWxpemVkSFRNTDtcbiAgfTtcbiAgRE9NUHVyaWZ5LnNldENvbmZpZyA9IGZ1bmN0aW9uICgpIHtcbiAgICBsZXQgY2ZnID0gYXJndW1lbnRzLmxlbmd0aCA+IDAgJiYgYXJndW1lbnRzWzBdICE9PSB1bmRlZmluZWQgPyBhcmd1bWVudHNbMF0gOiB7fTtcbiAgICBfcGFyc2VDb25maWcoY2ZnKTtcbiAgICBTRVRfQ09ORklHID0gdHJ1ZTtcbiAgfTtcbiAgRE9NUHVyaWZ5LmNsZWFyQ29uZmlnID0gZnVuY3Rpb24gKCkge1xuICAgIENPTkZJRyA9IG51bGw7XG4gICAgU0VUX0NPTkZJRyA9IGZhbHNlO1xuICB9O1xuICBET01QdXJpZnkuaXNWYWxpZEF0dHJpYnV0ZSA9IGZ1bmN0aW9uICh0YWcsIGF0dHIsIHZhbHVlKSB7XG4gICAgLyogSW5pdGlhbGl6ZSBzaGFyZWQgY29uZmlnIHZhcnMgaWYgbmVjZXNzYXJ5LiAqL1xuICAgIGlmICghQ09ORklHKSB7XG4gICAgICBfcGFyc2VDb25maWcoe30pO1xuICAgIH1cbiAgICBjb25zdCBsY1RhZyA9IHRyYW5zZm9ybUNhc2VGdW5jKHRhZyk7XG4gICAgY29uc3QgbGNOYW1lID0gdHJhbnNmb3JtQ2FzZUZ1bmMoYXR0cik7XG4gICAgcmV0dXJuIF9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKTtcbiAgfTtcbiAgRE9NUHVyaWZ5LmFkZEhvb2sgPSBmdW5jdGlvbiAoZW50cnlQb2ludCwgaG9va0Z1bmN0aW9uKSB7XG4gICAgaWYgKHR5cGVvZiBob29rRnVuY3Rpb24gIT09ICdmdW5jdGlvbicpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXJyYXlQdXNoKGhvb2tzW2VudHJ5UG9pbnRdLCBob29rRnVuY3Rpb24pO1xuICB9O1xuICBET01QdXJpZnkucmVtb3ZlSG9vayA9IGZ1bmN0aW9uIChlbnRyeVBvaW50LCBob29rRnVuY3Rpb24pIHtcbiAgICBpZiAoaG9va0Z1bmN0aW9uICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGNvbnN0IGluZGV4ID0gYXJyYXlMYXN0SW5kZXhPZihob29rc1tlbnRyeVBvaW50XSwgaG9va0Z1bmN0aW9uKTtcbiAgICAgIHJldHVybiBpbmRleCA9PT0gLTEgPyB1bmRlZmluZWQgOiBhcnJheVNwbGljZShob29rc1tlbnRyeVBvaW50XSwgaW5kZXgsIDEpWzBdO1xuICAgIH1cbiAgICByZXR1cm4gYXJyYXlQb3AoaG9va3NbZW50cnlQb2ludF0pO1xuICB9O1xuICBET01QdXJpZnkucmVtb3ZlSG9va3MgPSBmdW5jdGlvbiAoZW50cnlQb2ludCkge1xuICAgIGhvb2tzW2VudHJ5UG9pbnRdID0gW107XG4gIH07XG4gIERPTVB1cmlmeS5yZW1vdmVBbGxIb29rcyA9IGZ1bmN0aW9uICgpIHtcbiAgICBob29rcyA9IF9jcmVhdGVIb29rc01hcCgpO1xuICB9O1xuICByZXR1cm4gRE9NUHVyaWZ5O1xufVxudmFyIHB1cmlmeSA9IGNyZWF0ZURPTVB1cmlmeSgpO1xuXG5leHBvcnQgeyBwdXJpZnkgYXMgZGVmYXVsdCB9O1xuLy8jIHNvdXJjZU1hcHBpbmdVUkw9cHVyaWZ5LmVzLm1qcy5tYXBcbiIsImltcG9ydCB7IGNvbmZpZyB9IGZyb20gXCIuLi9jb25maWdcIjtcbmltcG9ydCB7IGdldEF1dGhTdGF0ZSB9IGZyb20gXCIuL2F1dGhcIjtcbmltcG9ydCBET01QdXJpZnkgZnJvbSBcImRvbXB1cmlmeVwiO1xuXG5pbnRlcmZhY2UgU25pcHBldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRyaWdnZXI6IHN0cmluZztcbiAgbGFiZWw6IHN0cmluZztcbiAgY29udGVudDogc3RyaW5nO1xuICBjYXRlZ29yeTogc3RyaW5nO1xuICB0eXBlOiBcInRleHRcIiB8IFwiY29kZVwiIHwgXCJ0ZW1wbGF0ZVwiIHwgXCJtZXNzYWdlXCI7XG4gIGlzRmF2b3JpdGU6IGJvb2xlYW47XG59XG5cbi8vIENvbnZlcnQgTW9uZ29EQiBzbmlwcGV0IHRvIGV4dGVuc2lvbiBmb3JtYXRcbmNvbnN0IGNvbnZlcnRUb0V4dGVuc2lvbkZvcm1hdCA9IChzbmlwcGV0OiBhbnkpOiBTbmlwcGV0ID0+IHtcbiAgLy8gTWFrZSBzdXJlIHdlIGFsd2F5cyBoYXZlIGEgbGFiZWwsIHVzaW5nIHRyaWdnZXIgYXMgZmFsbGJhY2tcbiAgY29uc3QgbGFiZWwgPSBzbmlwcGV0LmxhYmVsIHx8IHNuaXBwZXQudHJpZ2dlciB8fCBcIlwiO1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IHNuaXBwZXQuX2lkLFxuICAgIHRyaWdnZXI6IHNuaXBwZXQudHJpZ2dlcixcbiAgICBsYWJlbCwgLy8gVXNlIHRoZSBwcm9jZXNzZWQgbGFiZWxcbiAgICBjb250ZW50OiBzbmlwcGV0LmNvbnRlbnQsXG4gICAgY2F0ZWdvcnk6IHNuaXBwZXQuY2F0ZWdvcnksXG4gICAgdHlwZTogc25pcHBldC50eXBlIHx8IFwidGV4dFwiLFxuICAgIGlzRmF2b3JpdGU6IHNuaXBwZXQuaXNGYXZvcml0ZSB8fCBmYWxzZSxcbiAgfTtcbn07XG5cbi8vIENvbnZlcnQgZXh0ZW5zaW9uIHNuaXBwZXQgdG8gTW9uZ29EQiBmb3JtYXRcbmNvbnN0IGNvbnZlcnRUb01vbmdvRm9ybWF0ID0gKHNuaXBwZXQ6IFNuaXBwZXQpID0+IHtcbiAgLy8gTWFrZSBzdXJlIHdlIGFsd2F5cyBoYXZlIGEgbGFiZWwsIHVzaW5nIHRyaWdnZXIgYXMgZmFsbGJhY2tcbiAgY29uc3QgbGFiZWwgPSBzbmlwcGV0LmxhYmVsIHx8IHNuaXBwZXQudHJpZ2dlcjtcblxuICByZXR1cm4ge1xuICAgIF9pZDogc25pcHBldC5pZCxcbiAgICB0cmlnZ2VyOiBzbmlwcGV0LnRyaWdnZXIsXG4gICAgbGFiZWwsIC8vIFVzZSB0aGUgcHJvY2Vzc2VkIGxhYmVsXG4gICAgY29udGVudDogc25pcHBldC5jb250ZW50LFxuICAgIGNhdGVnb3J5OiBzbmlwcGV0LmNhdGVnb3J5LFxuICAgIHR5cGU6IHNuaXBwZXQudHlwZSxcbiAgICBpc0Zhdm9yaXRlOiBzbmlwcGV0LmlzRmF2b3JpdGUsXG4gIH07XG59O1xuXG5leHBvcnQgY29uc3Qgc25pcHBldFNlcnZpY2UgPSB7XG4gIC8vIEZldGNoIGFsbCBzbmlwcGV0cyBmcm9tIHRoZSBiYWNrZW5kXG4gIGFzeW5jIGZldGNoU25pcHBldHMoKTogUHJvbWlzZTxTbmlwcGV0W10+IHtcbiAgICBjb25zdCBNQVhfUkVUUklFUyA9IDM7XG4gICAgY29uc3QgUkVUUllfREVMQVkgPSAxMDAwOyAvLyAxIHNlY29uZFxuICAgIGxldCByZXRyaWVzID0gMDtcblxuICAgIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGF1dGhTdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuICAgICAgICBpZiAoIWF1dGhTdGF0ZS50b2tlbikge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcIk5vIGF1dGggdG9rZW4gYXZhaWxhYmxlXCIpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gRmV0Y2hpbmcgc25pcHBldHMgZnJvbSBzZXJ2ZXIgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSkuLi5gXG4gICAgICAgICk7XG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBoZWFkZXJzOiB7XG4gICAgICAgICAgICBBdXRob3JpemF0aW9uOiBgQmVhcmVyICR7YXV0aFN0YXRlLnRva2VufWAsXG4gICAgICAgICAgICBcIkNhY2hlLUNvbnRyb2xcIjogXCJuby1jYWNoZSwgbm8tc3RvcmVcIixcbiAgICAgICAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQWNjZXB0OiBcImFwcGxpY2F0aW9uL2pzb25cIixcbiAgICAgICAgICB9LFxuICAgICAgICAgIGNyZWRlbnRpYWxzOiBcImluY2x1ZGVcIixcbiAgICAgICAgICBjYWNoZTogXCJuby1zdG9yZVwiLFxuICAgICAgICAgIG1vZGU6IFwiY29yc1wiLFxuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBGYWlsZWQgdG8gZmV0Y2ggc25pcHBldHM6ICR7cmVzcG9uc2Uuc3RhdHVzVGV4dH1gKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHNuaXBwZXRzID0gYXdhaXQgcmVzcG9uc2UuanNvbigpO1xuICAgICAgICBjb25zdCBleHRlbnNpb25TbmlwcGV0cyA9IHNuaXBwZXRzLm1hcChjb252ZXJ0VG9FeHRlbnNpb25Gb3JtYXQpO1xuXG4gICAgICAgIC8vIFVwZGF0ZSBjaHJvbWUuc3RvcmFnZS5sb2NhbCB3aXRoIHRoZSBsYXRlc3Qgc25pcHBldHNcbiAgICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KHsgc25pcHBldHM6IGV4dGVuc2lvblNuaXBwZXRzIH0pO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIltMb2FkRmFzdF0gU25pcHBldHMgZmV0Y2hlZCBhbmQgc3RvcmVkIHN1Y2Nlc3NmdWxseTpcIixcbiAgICAgICAgICBleHRlbnNpb25TbmlwcGV0cy5sZW5ndGhcbiAgICAgICAgKTtcblxuICAgICAgICByZXR1cm4gZXh0ZW5zaW9uU25pcHBldHM7XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICByZXRyaWVzKys7XG4gICAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgICAgYFtMb2FkRmFzdF0gRXJyb3IgZmV0Y2hpbmcgc25pcHBldHMgKGF0dGVtcHQgJHtyZXRyaWVzfS8ke01BWF9SRVRSSUVTfSk6YCxcbiAgICAgICAgICBlcnJvclxuICAgICAgICApO1xuXG4gICAgICAgIC8vIExvZyBkZXRhaWxlZCBuZXR3b3JrIGVycm9yIGluZm9ybWF0aW9uXG4gICAgICAgIGlmIChlcnJvciBpbnN0YW5jZW9mIFR5cGVFcnJvciAmJiBlcnJvci5tZXNzYWdlID09PSBcIkZhaWxlZCB0byBmZXRjaFwiKSB7XG4gICAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgICBcIltMb2FkRmFzdF0gTmV0d29yayBlcnJvciB3aGVuIGZldGNoaW5nIHNuaXBwZXRzIC0gdGhpcyBjb3VsZCBiZSBkdWUgdG86XCJcbiAgICAgICAgICApO1xuICAgICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgICAgXCItIENPUlMgaXNzdWVzOiBUaGUgc2VydmVyIG1heSBub3QgYWxsb3cgcmVxdWVzdHMgZnJvbSB0aGUgZXh0ZW5zaW9uXCJcbiAgICAgICAgICApO1xuICAgICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgICAgXCItIENsb3VkZmxhcmUgYmxvY2tpbmc6IFNlY3VyaXR5IHJ1bGVzIG1heSBiZSBibG9ja2luZyB0aGUgcmVxdWVzdFwiXG4gICAgICAgICAgKTtcbiAgICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICAgIFwiLSBTZXJ2ZXIgdW5yZWFjaGFibGU6IFRoZSBzZXJ2ZXIgbWlnaHQgYmUgZG93biBvciBETlMgaXNzdWVzXCJcbiAgICAgICAgICApO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSWYgd2UndmUgcmVhY2hlZCBtYXggcmV0cmllcywgdXNlIGxvY2FsIHNuaXBwZXRzXG4gICAgICAgIGlmIChyZXRyaWVzID49IE1BWF9SRVRSSUVTKSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBNYXhpbXVtIHJldHJ5IGF0dGVtcHRzIHJlYWNoZWQgZm9yIGZldGNoaW5nIHNuaXBwZXRzXCJcbiAgICAgICAgICApO1xuXG4gICAgICAgICAgLy8gUmV0dXJuIGFueSBsb2NhbCBzbmlwcGV0cyBhcyBmYWxsYmFja1xuICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCB7IHNuaXBwZXRzID0gW10gfSA9IGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcbiAgICAgICAgICAgICAgXCJzbmlwcGV0c1wiXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBVc2luZyBsb2NhbCBzbmlwcGV0cyBhcyBmYWxsYmFjazpcIixcbiAgICAgICAgICAgICAgc25pcHBldHMubGVuZ3RoXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgcmV0dXJuIHNuaXBwZXRzO1xuICAgICAgICAgIH0gY2F0Y2ggKHN0b3JhZ2VFcnJvcikge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICAgICAgXCJbTG9hZEZhc3RdIEZhaWxlZCB0byBnZXQgbG9jYWwgc25pcHBldHM6XCIsXG4gICAgICAgICAgICAgIHN0b3JhZ2VFcnJvclxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHJldHVybiBbXTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBXYWl0IGJlZm9yZSByZXRyeWluZyB3aXRoIGV4cG9uZW50aWFsIGJhY2tvZmZcbiAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+XG4gICAgICAgICAgc2V0VGltZW91dChyZXNvbHZlLCBSRVRSWV9ERUxBWSAqIE1hdGgucG93KDIsIHJldHJpZXMgLSAxKSlcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUaGlzIHNob3VsZCBuZXZlciBiZSByZWFjaGVkIGJ1dCBUeXBlU2NyaXB0IG5lZWRzIGEgcmV0dXJuXG4gICAgcmV0dXJuIFtdO1xuICB9LFxuXG4gIC8vIENyZWF0ZSBhIG5ldyBzbmlwcGV0XG4gIGFzeW5jIGNyZWF0ZVNuaXBwZXQoc25pcHBldERhdGE6IE9taXQ8U25pcHBldCwgXCJpZFwiPik6IFByb21pc2U8U25pcHBldD4ge1xuICAgIGNvbnN0IE1BWF9SRVRSSUVTID0gMztcbiAgICBjb25zdCBSRVRSWV9ERUxBWSA9IDEwMDA7XG4gICAgbGV0IHJldHJpZXMgPSAwO1xuXG4gICAgd2hpbGUgKHJldHJpZXMgPCBNQVhfUkVUUklFUykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgYXV0aFN0YXRlID0gYXdhaXQgZ2V0QXV0aFN0YXRlKCk7XG4gICAgICAgIGlmICghYXV0aFN0YXRlLnRva2VuKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTm8gYXV0aCB0b2tlbiBhdmFpbGFibGVcIik7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBgW0xvYWRGYXN0XSBDcmVhdGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pLi4uYFxuICAgICAgICApO1xuXG4gICAgICAgIC8vIENyZWF0ZSBzbmlwcGV0IGluIHRoZSBiYWNrZW5kXG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgIGhlYWRlcnM6IHtcbiAgICAgICAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQXV0aG9yaXphdGlvbjogYEJlYXJlciAke2F1dGhTdGF0ZS50b2tlbn1gLFxuICAgICAgICAgICAgXCJDYWNoZS1Db250cm9sXCI6IFwibm8tY2FjaGUsIG5vLXN0b3JlXCIsXG4gICAgICAgICAgfSxcbiAgICAgICAgICBjcmVkZW50aWFsczogXCJpbmNsdWRlXCIsXG4gICAgICAgICAgY2FjaGU6IFwibm8tc3RvcmVcIixcbiAgICAgICAgICBtb2RlOiBcImNvcnNcIixcbiAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAuLi5zbmlwcGV0RGF0YSxcbiAgICAgICAgICAgIGNvbnRlbnQ6IERPTVB1cmlmeS5zYW5pdGl6ZShzbmlwcGV0RGF0YS5jb250ZW50KSxcbiAgICAgICAgICB9KSxcbiAgICAgICAgfSk7XG5cbiAgICAgICAgaWYgKCFyZXNwb25zZS5vaykge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihgRmFpbGVkIHRvIGNyZWF0ZSBzbmlwcGV0OiAke3Jlc3BvbnNlLnN0YXR1c1RleHR9YCk7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBjcmVhdGVkU25pcHBldCA9IGF3YWl0IHJlc3BvbnNlLmpzb24oKTtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uU25pcHBldCA9IGNvbnZlcnRUb0V4dGVuc2lvbkZvcm1hdChjcmVhdGVkU25pcHBldCk7XG5cbiAgICAgICAgLy8gVXBkYXRlIGNocm9tZS5zdG9yYWdlLmxvY2FsIHdpdGggdGhlIG5ldyBzbmlwcGV0XG4gICAgICAgIGNvbnN0IHsgc25pcHBldHMgPSBbXSB9ID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFwic25pcHBldHNcIik7XG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7XG4gICAgICAgICAgc25pcHBldHM6IFsuLi5zbmlwcGV0cywgZXh0ZW5zaW9uU25pcHBldF0sXG4gICAgICAgIH0pO1xuXG4gICAgICAgIHJldHVybiBleHRlbnNpb25TbmlwcGV0O1xuICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICBgW0xvYWRGYXN0XSBFcnJvciBjcmVhdGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pOmAsXG4gICAgICAgICAgZXJyb3JcbiAgICAgICAgKTtcblxuICAgICAgICBpZiAocmV0cmllcyA8IE1BWF9SRVRSSUVTIC0gMSkge1xuICAgICAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KHJlc29sdmUsIFJFVFJZX0RFTEFZKSk7XG4gICAgICAgICAgcmV0cmllcysrO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IGVycm9yO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVGhpcyBsaW5lIHNob3VsZCBuZXZlciBiZSByZWFjaGVkIGR1ZSB0byB0aGUgdGhyb3cgaW4gdGhlIGNhdGNoIGJsb2NrXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiRmFpbGVkIHRvIGNyZWF0ZSBzbmlwcGV0IGFmdGVyIG1heGltdW0gcmV0cmllc1wiKTtcbiAgfSxcblxuICAvLyBVcGRhdGUgYW4gZXhpc3Rpbmcgc25pcHBldFxuICBhc3luYyB1cGRhdGVTbmlwcGV0KHNuaXBwZXQ6IFNuaXBwZXQpOiBQcm9taXNlPFNuaXBwZXQ+IHtcbiAgICBjb25zdCBNQVhfUkVUUklFUyA9IDM7XG4gICAgY29uc3QgUkVUUllfREVMQVkgPSAxMDAwO1xuICAgIGxldCByZXRyaWVzID0gMDtcblxuICAgIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGF1dGhTdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuICAgICAgICBpZiAoIWF1dGhTdGF0ZS50b2tlbikge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcIk5vIGF1dGggdG9rZW4gYXZhaWxhYmxlXCIpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gVXBkYXRpbmcgc25pcHBldCAoYXR0ZW1wdCAke1xuICAgICAgICAgICAgcmV0cmllcyArIDFcbiAgICAgICAgICB9LyR7TUFYX1JFVFJJRVN9KS4uLmBcbiAgICAgICAgKTtcblxuICAgICAgICAvLyBDcmVhdGUgYSBmcmVzaCBvYmplY3QgdG8gYXZvaWQgYW55IHJlZmVyZW5jZSBpc3N1ZXNcbiAgICAgICAgY29uc3QgbW9uZ29TbmlwcGV0ID0ge1xuICAgICAgICAgIF9pZDogc25pcHBldC5pZCxcbiAgICAgICAgICB0cmlnZ2VyOiBzbmlwcGV0LnRyaWdnZXIsXG4gICAgICAgICAgbGFiZWw6IHNuaXBwZXQubGFiZWwsIC8vIEVuc3VyZSBsYWJlbCBpcyBpbmNsdWRlZFxuICAgICAgICAgIGNvbnRlbnQ6IERPTVB1cmlmeS5zYW5pdGl6ZShzbmlwcGV0LmNvbnRlbnQpLFxuICAgICAgICAgIGNhdGVnb3J5OiBzbmlwcGV0LmNhdGVnb3J5LFxuICAgICAgICAgIHR5cGU6IHNuaXBwZXQudHlwZSxcbiAgICAgICAgICBpc0Zhdm9yaXRlOiBzbmlwcGV0LmlzRmF2b3JpdGUsXG4gICAgICAgIH07XG5cbiAgICAgICAgLy8gQWN0dWFsIHVwZGF0ZSByZXF1ZXN0XG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBtZXRob2Q6IFwiUFVUXCIsXG4gICAgICAgICAgaGVhZGVyczoge1xuICAgICAgICAgICAgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIsXG4gICAgICAgICAgICBBY2NlcHQ6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQXV0aG9yaXphdGlvbjogYEJlYXJlciAke2F1dGhTdGF0ZS50b2tlbn1gLFxuICAgICAgICAgICAgXCJDYWNoZS1Db250cm9sXCI6IFwibm8tY2FjaGUsIG5vLXN0b3JlXCIsXG4gICAgICAgICAgfSxcbiAgICAgICAgICBjcmVkZW50aWFsczogXCJpbmNsdWRlXCIsXG4gICAgICAgICAgY2FjaGU6IFwibm8tc3RvcmVcIixcbiAgICAgICAgICBtb2RlOiBcImNvcnNcIixcbiAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeShtb25nb1NuaXBwZXQpLFxuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBGYWlsZWQgdG8gdXBkYXRlIHNuaXBwZXQ6ICR7cmVzcG9uc2Uuc3RhdHVzVGV4dH1gKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHVwZGF0ZWRTbmlwcGV0ID0gYXdhaXQgcmVzcG9uc2UuanNvbigpO1xuXG4gICAgICAgIC8vIEZvcmNlIGxhYmVsIHRvIGJlIHByZXNlbnQgaW4gdGhlIGV4dGVuc2lvbiBmb3JtYXRcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uU25pcHBldCA9IHtcbiAgICAgICAgICAuLi5jb252ZXJ0VG9FeHRlbnNpb25Gb3JtYXQodXBkYXRlZFNuaXBwZXQpLFxuICAgICAgICAgIGxhYmVsOiB1cGRhdGVkU25pcHBldC5sYWJlbCB8fCB1cGRhdGVkU25pcHBldC50cmlnZ2VyLCAvLyBFbnN1cmUgbGFiZWwgaXMgbmV2ZXIgZW1wdHlcbiAgICAgICAgfTtcblxuICAgICAgICAvLyBVcGRhdGUgY2hyb21lLnN0b3JhZ2UubG9jYWwgd2l0aCB0aGUgdXBkYXRlZCBzbmlwcGV0XG4gICAgICAgIGNvbnN0IHsgc25pcHBldHMgPSBbXSB9ID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFwic25pcHBldHNcIik7XG5cbiAgICAgICAgLy8gQ3JlYXRlIGEgY29tcGxldGVseSBuZXcgYXJyYXkgZm9yIHRoZSB1cGRhdGVkIHNuaXBwZXRzIHRvIGF2b2lkIHJlZmVyZW5jZSBpc3N1ZXNcbiAgICAgICAgY29uc3QgdXBkYXRlZFNuaXBwZXRzID0gc25pcHBldHMubWFwKChzOiBTbmlwcGV0KSA9PiB7XG4gICAgICAgICAgaWYgKHMuaWQgPT09IGV4dGVuc2lvblNuaXBwZXQuaWQpIHtcbiAgICAgICAgICAgIHJldHVybiB7IC4uLmV4dGVuc2lvblNuaXBwZXQgfTsgLy8gQ3JlYXRlIGEgbmV3IG9iamVjdCB0byBhdm9pZCByZWZlcmVuY2UgaXNzdWVzXG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiB7IC4uLnMgfTsgLy8gQ3JlYXRlIG5ldyBvYmplY3QgZm9yIGFsbCBpdGVtcyB0byBhdm9pZCByZWZlcmVuY2UgaXNzdWVzXG4gICAgICAgIH0pO1xuXG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiB1cGRhdGVkU25pcHBldHMgfSk7XG5cbiAgICAgICAgcmV0dXJuIGV4dGVuc2lvblNuaXBwZXQ7XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICBjb25zb2xlLmVycm9yKFxuICAgICAgICAgIGBbTG9hZEZhc3RdIEVycm9yIHVwZGF0aW5nIHNuaXBwZXQgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSk6YCxcbiAgICAgICAgICBlcnJvclxuICAgICAgICApO1xuXG4gICAgICAgIGlmIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMgLSAxKSB7XG4gICAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgUkVUUllfREVMQVkpKTtcbiAgICAgICAgICByZXRyaWVzKys7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhyb3cgZXJyb3I7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUaGlzIGxpbmUgc2hvdWxkIG5ldmVyIGJlIHJlYWNoZWQgZHVlIHRvIHRoZSB0aHJvdyBpbiB0aGUgY2F0Y2ggYmxvY2tcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJGYWlsZWQgdG8gdXBkYXRlIHNuaXBwZXQgYWZ0ZXIgbWF4aW11bSByZXRyaWVzXCIpO1xuICB9LFxuXG4gIC8vIERlbGV0ZSBhIHNuaXBwZXRcbiAgYXN5bmMgZGVsZXRlU25pcHBldChpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgTUFYX1JFVFJJRVMgPSAzO1xuICAgIGNvbnN0IFJFVFJZX0RFTEFZID0gMTAwMDtcbiAgICBsZXQgcmV0cmllcyA9IDA7XG5cbiAgICB3aGlsZSAocmV0cmllcyA8IE1BWF9SRVRSSUVTKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBhdXRoU3RhdGUgPSBhd2FpdCBnZXRBdXRoU3RhdGUoKTtcbiAgICAgICAgaWYgKCFhdXRoU3RhdGUudG9rZW4pIHtcbiAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXCJObyBhdXRoIHRva2VuIGF2YWlsYWJsZVwiKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgIGBbTG9hZEZhc3RdIERlbGV0aW5nIHNuaXBwZXQgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSkuLi5gXG4gICAgICAgICk7XG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0cy8ke2lkfWAsIHtcbiAgICAgICAgICBtZXRob2Q6IFwiREVMRVRFXCIsXG4gICAgICAgICAgaGVhZGVyczoge1xuICAgICAgICAgICAgQXV0aG9yaXphdGlvbjogYEJlYXJlciAke2F1dGhTdGF0ZS50b2tlbn1gLFxuICAgICAgICAgICAgXCJDYWNoZS1Db250cm9sXCI6IFwibm8tY2FjaGUsIG5vLXN0b3JlXCIsXG4gICAgICAgICAgfSxcbiAgICAgICAgICBjcmVkZW50aWFsczogXCJpbmNsdWRlXCIsXG4gICAgICAgICAgY2FjaGU6IFwibm8tc3RvcmVcIixcbiAgICAgICAgICBtb2RlOiBcImNvcnNcIixcbiAgICAgICAgfSk7XG5cbiAgICAgICAgaWYgKCFyZXNwb25zZS5vaykge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihgRmFpbGVkIHRvIGRlbGV0ZSBzbmlwcGV0OiAke3Jlc3BvbnNlLnN0YXR1c1RleHR9YCk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVcGRhdGUgY2hyb21lLnN0b3JhZ2UubG9jYWwgYnkgcmVtb3ZpbmcgdGhlIGRlbGV0ZWQgc25pcHBldFxuICAgICAgICBjb25zdCB7IHNuaXBwZXRzID0gW10gfSA9IGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcInNuaXBwZXRzXCIpO1xuICAgICAgICBjb25zdCB1cGRhdGVkU25pcHBldHMgPSBzbmlwcGV0cy5maWx0ZXIoXG4gICAgICAgICAgKHNuaXBwZXQ6IFNuaXBwZXQpID0+IHNuaXBwZXQuaWQgIT09IGlkXG4gICAgICAgICk7XG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiB1cGRhdGVkU25pcHBldHMgfSk7XG5cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICBgW0xvYWRGYXN0XSBFcnJvciBkZWxldGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pOmAsXG4gICAgICAgICAgZXJyb3JcbiAgICAgICAgKTtcblxuICAgICAgICBpZiAocmV0cmllcyA8IE1BWF9SRVRSSUVTIC0gMSkge1xuICAgICAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KHJlc29sdmUsIFJFVFJZX0RFTEFZKSk7XG4gICAgICAgICAgcmV0cmllcysrO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IGVycm9yO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVGhpcyBsaW5lIHNob3VsZCBuZXZlciBiZSByZWFjaGVkIGR1ZSB0byB0aGUgdGhyb3cgaW4gdGhlIGNhdGNoIGJsb2NrXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiRmFpbGVkIHRvIGRlbGV0ZSBzbmlwcGV0IGFmdGVyIG1heGltdW0gcmV0cmllc1wiKTtcbiAgfSxcblxuICAvLyBTeW5jIHNuaXBwZXRzIGJldHdlZW4gYmFja2VuZCBhbmQgbG9jYWwgc3RvcmFnZVxuICBhc3luYyBzeW5jU25pcHBldHMoKTogUHJvbWlzZTxTbmlwcGV0W10+IHtcbiAgICB0cnkge1xuICAgICAgLy8gRmV0Y2ggc25pcHBldHMgZnJvbSBiYWNrZW5kXG4gICAgICBjb25zdCBiYWNrZW5kU25pcHBldHMgPSBhd2FpdCB0aGlzLmZldGNoU25pcHBldHMoKTtcblxuICAgICAgLy8gR2V0IGxvY2FsIHNuaXBwZXRzIGZyb20gY2hyb21lLnN0b3JhZ2UubG9jYWxcbiAgICAgIGNvbnN0IHsgc25pcHBldHM6IGxvY2FsU25pcHBldHMgPSBbXSB9ID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFxuICAgICAgICBcInNuaXBwZXRzXCJcbiAgICAgICk7XG5cbiAgICAgIC8vIFVwZGF0ZSBjaHJvbWUuc3RvcmFnZS5sb2NhbCB3aXRoIHRoZSBsYXRlc3Qgc25pcHBldHNcbiAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiBiYWNrZW5kU25pcHBldHMgfSk7XG5cbiAgICAgIHJldHVybiBiYWNrZW5kU25pcHBldHM7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIHN5bmNpbmcgc25pcHBldHM6XCIsIGVycm9yKTtcbiAgICAgIHJldHVybiBbXTtcbiAgICB9XG4gIH0sXG5cbiAgLy8gR2V0IHNuaXBwZXRzIGZvciBleHRlbnNpb25cbiAgYXN5bmMgZ2V0U25pcHBldHMoKTogUHJvbWlzZTxTbmlwcGV0W10+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgeyBzbmlwcGV0cyA9IFtdIH0gPSBhd2FpdCBjaHJvbWUuc3RvcmFnZS5sb2NhbC5nZXQoXCJzbmlwcGV0c1wiKTtcbiAgICAgIHJldHVybiBzbmlwcGV0cztcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3IgZ2V0dGluZyBzbmlwcGV0czpcIiwgZXJyb3IpO1xuICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgfSxcblxuICAvLyBNZXJnZSBzbmlwcGV0cyBmcm9tIGJhY2tlbmQgYW5kIGV4dGVuc2lvblxuICBhc3luYyBtZXJnZVNuaXBwZXRzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBHZXQgYmFja2VuZCBzbmlwcGV0c1xuICAgICAgY29uc3QgYmFja2VuZFNuaXBwZXRzID0gYXdhaXQgdGhpcy5mZXRjaFNuaXBwZXRzKCk7XG5cbiAgICAgIC8vIEdldCBleHRlbnNpb24gc25pcHBldHNcbiAgICAgIGNvbnN0IHsgc25pcHBldHM6IGV4dGVuc2lvblNuaXBwZXRzID0gW10gfSA9XG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcInNuaXBwZXRzXCIpO1xuXG4gICAgICAvLyBVcGRhdGUgY2hyb21lLnN0b3JhZ2UubG9jYWwgd2l0aCB0aGUgbWVyZ2VkIHNuaXBwZXRzXG4gICAgICBhd2FpdCBjaHJvbWUuc3RvcmFnZS5sb2NhbC5zZXQoeyBzbmlwcGV0czogYmFja2VuZFNuaXBwZXRzIH0pO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBFcnJvciBtZXJnaW5nIHNuaXBwZXRzOlwiLCBlcnJvcik7XG4gICAgfVxuICB9LFxufTtcbiIsImltcG9ydCB7IGNvbmZpZyB9IGZyb20gXCIuLi9zcmMvY29uZmlnXCI7XG5pbXBvcnQge1xuICBhdXRoZW50aWNhdGVFeHRlbnNpb24sXG4gIGNoZWNrQXV0aFN0YXR1cyxcbiAgdmVyaWZ5VG9rZW4sXG4gIGdldEF1dGhTdGF0ZSxcbn0gZnJvbSBcIi4uL3NyYy9saWIvYXV0aFwiO1xuaW1wb3J0IHsgc25pcHBldFNlcnZpY2UgfSBmcm9tIFwiLi4vc3JjL2xpYi9zbmlwcGV0U2VydmljZVwiO1xuLy8gSW1wb3J0IGJ1dCBkb24ndCB1c2UgdGhlIGxvZ2dlciBpbnRlZ3JhdGlvblxuaW1wb3J0IHsgaW50ZWdyYXRlTG9nZ2VyIH0gZnJvbSBcIi4uL3NyYy9saWIvbG9nZ2VySW50ZWdyYXRpb25cIjtcblxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQmFja2dyb3VuZCgoKSA9PiB7XG4gIC8vIFRoaXMgaXMgbm93IGEgbm8tb3AgZnVuY3Rpb25cbiAgaW50ZWdyYXRlTG9nZ2VyKCk7XG5cbiAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEJhY2tncm91bmQgc2NyaXB0IHN0YXJ0aW5nLi4uXCIpO1xuICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gRGVidWcgbW9kZTpcIiwgY29uZmlnLmRlYnVnKTtcblxuICAvLyBBZGQgYSBmdW5jdGlvbiB0byByZXRyeSBhdXRoZW50aWNhdGlvbiB3aXRoIGV4cG9uZW50aWFsIGJhY2tvZmZcbiAgY29uc3QgYXV0aGVudGljYXRlV2l0aFJldHJ5ID0gYXN5bmMgKFxuICAgIHNob3VsZE9wZW5TZXR0aW5nczogYm9vbGVhbiA9IGZhbHNlXG4gICk6IFByb21pc2U8Ym9vbGVhbj4gPT4ge1xuICAgIGNvbnN0IE1BWF9SRVRSSUVTID0gMztcbiAgICBjb25zdCBCQVNFX0RFTEFZID0gMjAwMDsgLy8gMiBzZWNvbmRzXG4gICAgbGV0IHJldHJpZXMgPSAwO1xuXG4gICAgd2hpbGUgKHJldHJpZXMgPCBNQVhfUkVUUklFUykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gQXV0aGVudGljYXRpbmcgKGF0dGVtcHQgJHtyZXRyaWVzICsgMX0vJHtNQVhfUkVUUklFU30pLi4uYFxuICAgICAgICApO1xuICAgICAgICBjb25zdCBpc0F1dGhlbnRpY2F0ZWQgPSBhd2FpdCBhdXRoZW50aWNhdGVFeHRlbnNpb24oc2hvdWxkT3BlblNldHRpbmdzKTtcbiAgICAgICAgcmV0dXJuIGlzQXV0aGVudGljYXRlZDtcbiAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgIHJldHJpZXMrKztcbiAgICAgICAgY29uc3QgZGVsYXkgPSBCQVNFX0RFTEFZICogTWF0aC5wb3coMiwgcmV0cmllcyAtIDEpOyAvLyBFeHBvbmVudGlhbCBiYWNrb2ZmXG4gICAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgICAgYFtMb2FkRmFzdF0gQXV0aGVudGljYXRpb24gYXR0ZW1wdCAke3JldHJpZXN9IGZhaWxlZDpgLFxuICAgICAgICAgIGVycm9yXG4gICAgICAgICk7XG5cbiAgICAgICAgaWYgKHJldHJpZXMgPj0gTUFYX1JFVFJJRVMpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBBbGwgYXV0aGVudGljYXRpb24gYXR0ZW1wdHMgZmFpbGVkXCIpO1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnNvbGUubG9nKGBbTG9hZEZhc3RdIFJldHJ5aW5nIGluICR7ZGVsYXl9bXMuLi5gKTtcbiAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgZGVsYXkpKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gZmFsc2U7XG4gIH07XG5cbiAgLy8gSW5pdGlhbGl6ZSBhdXRoZW50aWNhdGlvbiBvbiBzdGFydHVwIC0gZG9uJ3Qgb3BlbiBzZXR0aW5ncyBwYWdlXG4gIGF1dGhlbnRpY2F0ZVdpdGhSZXRyeShmYWxzZSlcbiAgICAudGhlbihhc3luYyAoaXNBdXRoZW50aWNhdGVkKSA9PiB7XG4gICAgICBpZiAoaXNBdXRoZW50aWNhdGVkKSB7XG4gICAgICAgIC8vIEFmdGVyIHN1Y2Nlc3NmdWwgYXV0aGVudGljYXRpb24sIHN5bmMgc25pcHBldHNcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBhd2FpdCBzbmlwcGV0U2VydmljZS5zeW5jU25pcHBldHMoKTtcbiAgICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBJbml0aWFsIHN5bmMgZmFpbGVkOlwiLCBlcnJvcik7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIElmIGF1dGhlbnRpY2F0aW9uIGZhaWxlZCwgd2UnbGwgc3RpbGwgdXNlIGxvY2FsIHNuaXBwZXRzXG4gICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgIFwiW0xvYWRGYXN0XSBBdXRoZW50aWNhdGlvbiB1bnN1Y2Nlc3NmdWwsIHVzaW5nIGxvY2FsIHNuaXBwZXRzIG9ubHlcIlxuICAgICAgICApO1xuICAgICAgfVxuICAgIH0pXG4gICAgLmNhdGNoKChlcnJvcikgPT4ge1xuICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gSW5pdGlhbCBhdXRoZW50aWNhdGlvbiBwcm9jZXNzIGZhaWxlZDpcIiwgZXJyb3IpO1xuICAgIH0pO1xuXG4gIC8vIFJlbW92ZSBwZXJpb2RpYyBhdXRoIGNoZWNrIGFuZCBvbmx5IGtlZXAgc25pcHBldCBzeW5jXG4gIHNldEludGVydmFsKGFzeW5jICgpID0+IHtcbiAgICBjb25zdCBhdXRoU3RhdGUgPSBhd2FpdCBnZXRBdXRoU3RhdGUoKTtcbiAgICBpZiAoYXV0aFN0YXRlLmlzQXV0aGVudGljYXRlZCkge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgc25pcHBldFNlcnZpY2Uuc3luY1NuaXBwZXRzKCk7XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBQZXJpb2RpYyBzeW5jIGZhaWxlZDpcIiwgZXJyb3IpO1xuICAgICAgfVxuICAgIH1cbiAgfSwgNSAqIDYwICogMTAwMCk7XG5cbiAgLy8gTGlzdGVuIGZvciBzdG9yYWdlIGNoYW5nZXNcbiAgYnJvd3Nlci5zdG9yYWdlLm9uQ2hhbmdlZC5hZGRMaXN0ZW5lcigoY2hhbmdlcywgbmFtZXNwYWNlKSA9PiB7XG4gICAgaWYgKG5hbWVzcGFjZSA9PT0gXCJsb2NhbFwiICYmIGNoYW5nZXMudG9rZW4pIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBBdXRoIHRva2VuIGNoYW5nZWQsIHN5bmNpbmcgc25pcHBldHMuLi5cIik7XG4gICAgICBnZXRBdXRoU3RhdGUoKS50aGVuKGFzeW5jIChhdXRoU3RhdGUpID0+IHtcbiAgICAgICAgaWYgKGF1dGhTdGF0ZS5pc0F1dGhlbnRpY2F0ZWQpIHtcbiAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgYXdhaXQgc25pcHBldFNlcnZpY2Uuc3luY1NuaXBwZXRzKCk7XG4gICAgICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIFN5bmMgYWZ0ZXIgdG9rZW4gY2hhbmdlIGZhaWxlZDpcIiwgZXJyb3IpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfVxuICB9KTtcblxuICAvLyBEZWZhdWx0IHNuaXBwZXRzIGZvciBuZXcgaW5zdGFsbGF0aW9uc1xuICBjb25zdCBERUZBVUxUX1NOSVBQRVRTID0gW1xuICAgIHtcbiAgICAgIGlkOiBjcnlwdG8ucmFuZG9tVVVJRCgpLFxuICAgICAgdHJpZ2dlcjogXCIuaGlcIixcbiAgICAgIGxhYmVsOiBcIkdyZWV0aW5nXCIsXG4gICAgICBjb250ZW50OiBcInRlc3RcIixcbiAgICAgIGNhdGVnb3J5OiBcIlRlbXBsYXRlc1wiLFxuICAgICAgdHlwZTogXCJ0ZXh0XCIgYXMgY29uc3QsXG4gICAgICBpc0Zhdm9yaXRlOiBmYWxzZSxcbiAgICB9LFxuICBdO1xuXG4gIC8vIEluaXRpYWxpemUgc3RvcmFnZSB3aXRoIGRlZmF1bHQgc25pcHBldHMgb24gaW5zdGFsbGF0aW9uXG4gIGJyb3dzZXIucnVudGltZS5vbkluc3RhbGxlZC5hZGRMaXN0ZW5lcihhc3luYyAoZGV0YWlscykgPT4ge1xuICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBFeHRlbnNpb24gaW5zdGFsbGVkL3VwZGF0ZWQ6XCIsIGRldGFpbHMucmVhc29uKTtcblxuICAgIHRyeSB7XG4gICAgICBpZiAoZGV0YWlscy5yZWFzb24gPT09IFwiaW5zdGFsbFwiKSB7XG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBJbml0aWFsaXppbmcgZXh0ZW5zaW9uIHN0b3JhZ2UuLi5cIik7XG4gICAgICAgIGF3YWl0IGJyb3dzZXIuc3RvcmFnZS5sb2NhbC5zZXQoeyBzbmlwcGV0czogREVGQVVMVF9TTklQUEVUUyB9KTtcbiAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFN0b3JhZ2UgaW5pdGlhbGl6ZWQgc3VjY2Vzc2Z1bGx5XCIpO1xuXG4gICAgICAgIC8vIE9ubHkgb3BlbiBzZXR0aW5ncyBwYWdlIG9uIGZyZXNoIGluc3RhbGxcbiAgICAgICAgY29uc3QgaXNBdXRoZW50aWNhdGVkID0gYXdhaXQgYXV0aGVudGljYXRlRXh0ZW5zaW9uKHRydWUpO1xuXG4gICAgICAgIC8vIElmIGF1dGhlbnRpY2F0ZWQsIHN5bmMgdGhlIGRlZmF1bHQgc25pcHBldHMgdG8gYmFja2VuZFxuICAgICAgICBpZiAoaXNBdXRoZW50aWNhdGVkKSB7XG4gICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGZvciAoY29uc3Qgc25pcHBldCBvZiBERUZBVUxUX1NOSVBQRVRTKSB7XG4gICAgICAgICAgICAgIGF3YWl0IHNuaXBwZXRTZXJ2aWNlLmNyZWF0ZVNuaXBwZXQoc25pcHBldCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gRGVmYXVsdCBzbmlwcGV0cyBzeW5jZWQgdG8gYmFja2VuZFwiKTtcbiAgICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3Igc3luY2luZyBkZWZhdWx0IHNuaXBwZXRzOlwiLCBlcnJvcik7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBGb3IgdXBkYXRlcyBvciBvdGhlciBjYXNlcywganVzdCBjaGVjayBhdXRoIHdpdGhvdXQgb3BlbmluZyBzZXR0aW5nc1xuICAgICAgICBhd2FpdCBhdXRoZW50aWNhdGVFeHRlbnNpb24oZmFsc2UpO1xuICAgICAgfVxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBFcnJvciBtYW5hZ2luZyBzdG9yYWdlOlwiLCBlcnJvcik7XG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIC8vIENoZWNrIGlmIGRlZmF1bHQgc25pcHBldHMgYWxyZWFkeSBleGlzdFxuICAgICAgYnJvd3Nlci5zdG9yYWdlLmxvY2FsLmdldChbXCJzbmlwcGV0c1wiXSwgKHJlc3VsdCkgPT4ge1xuICAgICAgICBpZiAoIXJlc3VsdC5zbmlwcGV0cyB8fCByZXN1bHQuc25pcHBldHMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEluaXRpYWxpemluZyBkZWZhdWx0IHNuaXBwZXRzLi4uXCIpO1xuICAgICAgICAgIGJyb3dzZXIuc3RvcmFnZS5sb2NhbC5zZXQoeyBzbmlwcGV0czogREVGQVVMVF9TTklQUEVUUyB9KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIGluaXRpYWxpemluZyBkZWZhdWx0IHNuaXBwZXRzOlwiLCBlcnJvcik7XG4gICAgfVxuICB9KTtcblxuICAvLyBUcmFjayBpbml0aWFsaXplZCB0YWJzXG4gIGNvbnN0IGluaXRpYWxpemVkVGFicyA9IG5ldyBTZXQoKTtcblxuICAvLyBIYW5kbGUgbWVzc2FnZXMgZnJvbSBjb250ZW50IHNjcmlwdFxuICBicm93c2VyLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlLCBzZW5kZXIsIHNlbmRSZXNwb25zZSkgPT4ge1xuICAgIGlmIChjb25maWcuZGVidWcpIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0IERlYnVnXSBNZXNzYWdlIHJlY2VpdmVkOlwiLCB7XG4gICAgICAgIG1lc3NhZ2UsXG4gICAgICAgIHNlbmRlcixcbiAgICAgICAgdGFiOiBzZW5kZXIudGFiPy5pZCxcbiAgICAgICAgdXJsOiBzZW5kZXIudGFiPy51cmwsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICBpZiAobWVzc2FnZS50eXBlID09PSBcIkNIRUNLX0FVVEhfU1RBVFVTXCIpIHtcbiAgICAgIGNoZWNrQXV0aFN0YXR1cygpLnRoZW4oKGlzQXV0aGVudGljYXRlZCkgPT4ge1xuICAgICAgICBzZW5kUmVzcG9uc2UoeyBpc0F1dGhlbnRpY2F0ZWQgfSk7XG4gICAgICB9KTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGlmIChtZXNzYWdlLnR5cGUgPT09IFwiR0VUX1NOSVBQRVRTXCIpIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBSZWNlaXZlZCBHRVRfU05JUFBFVFMgcmVxdWVzdFwiKTtcbiAgICAgIGJyb3dzZXIuc3RvcmFnZS5sb2NhbC5nZXQoW1wic25pcHBldHNcIl0sIChyZXN1bHQpID0+IHtcbiAgICAgICAgaWYgKGJyb3dzZXIucnVudGltZS5sYXN0RXJyb3IpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFxuICAgICAgICAgICAgXCJbTG9hZEZhc3RdIEVycm9yIGZldGNoaW5nIHNuaXBwZXRzOlwiLFxuICAgICAgICAgICAgYnJvd3Nlci5ydW50aW1lLmxhc3RFcnJvclxuICAgICAgICAgICk7XG4gICAgICAgICAgc2VuZFJlc3BvbnNlKHsgZXJyb3I6IGJyb3dzZXIucnVudGltZS5sYXN0RXJyb3IgfSk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gRW5zdXJlIHNuaXBwZXRzIGFyZSBhbHdheXMgcmV0dXJuZWQgYXMgYW4gYXJyYXlcbiAgICAgICAgbGV0IHNuaXBwZXRzID0gQXJyYXkuaXNBcnJheShyZXN1bHQuc25pcHBldHMpID8gcmVzdWx0LnNuaXBwZXRzIDogW107XG5cbiAgICAgICAgLy8gTG9nIHRoZSBhY3R1YWwgc25pcHBldHMgZm9yIGRlYnVnZ2luZ1xuICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gUmF3IHNuaXBwZXRzIGZyb20gc3RvcmFnZTpcIiwgcmVzdWx0LnNuaXBwZXRzKTtcbiAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFByb2Nlc3NlZCBzbmlwcGV0cyBhcnJheTpcIiwgc25pcHBldHMpO1xuXG4gICAgICAgIC8vIElmIG5vIHNuaXBwZXRzIGZvdW5kLCBpbml0aWFsaXplIHdpdGggZGVmYXVsdCBzbmlwcGV0c1xuICAgICAgICBpZiAoc25pcHBldHMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgc25pcHBldHMgPSBERUZBVUxUX1NOSVBQRVRTO1xuICAgICAgICAgIC8vIFN0b3JlIGRlZmF1bHQgc25pcHBldHNcbiAgICAgICAgICBicm93c2VyLnN0b3JhZ2UubG9jYWwuc2V0KHsgc25pcHBldHM6IERFRkFVTFRfU05JUFBFVFMgfSk7XG4gICAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgICBcIltMb2FkRmFzdF0gTm8gc25pcHBldHMgZm91bmQsIHVzaW5nIGRlZmF1bHRzOlwiLFxuICAgICAgICAgICAgREVGQVVMVF9TTklQUEVUU1xuICAgICAgICAgICk7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gU2VuZGluZyBzbmlwcGV0cyB0byBjb250ZW50IHNjcmlwdDpcIiwgc25pcHBldHMpO1xuICAgICAgICBzZW5kUmVzcG9uc2UoeyBzbmlwcGV0czogc25pcHBldHMgfSk7XG4gICAgICB9KTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGlmIChtZXNzYWdlLnR5cGUgPT09IFwiU1RPUkVfQVVUSF9UT0tFTlwiKSB7XG4gICAgICAoYXN5bmMgKCkgPT4ge1xuICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gU3RvcmluZyBwZXJtYW5lbnQgYXV0aCB0b2tlbi4uLlwiKTtcbiAgICAgICAgaWYgKCFtZXNzYWdlLnRva2VuPy50cmltKCkpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBObyB0b2tlbiBwcm92aWRlZFwiKTtcbiAgICAgICAgICBzZW5kUmVzcG9uc2UoeyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6IFwiTm8gdG9rZW4gcHJvdmlkZWRcIiB9KTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICB0cnkge1xuICAgICAgICAgIGNvbnN0IGlzVmFsaWQgPSBhd2FpdCB2ZXJpZnlUb2tlbihtZXNzYWdlLnRva2VuKTtcbiAgICAgICAgICBpZiAoaXNWYWxpZCkge1xuICAgICAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWVkIHN1Y2Nlc3NmdWxseVwiKTtcbiAgICAgICAgICAgIC8vIFRva2VuIHZlcmlmaWNhdGlvbiBhbHJlYWR5IHN0b3JlZCB0aGUgdG9rZW4gYW5kIHVwZGF0ZWQgYXV0aCBzdGF0ZVxuICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgYXdhaXQgc25pcHBldFNlcnZpY2Uuc3luY1NuaXBwZXRzKCk7XG4gICAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IHRydWUgfSk7XG4gICAgICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgICAgICBjb25zb2xlLmVycm9yKFxuICAgICAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBFcnJvciBzeW5jaW5nIGFmdGVyIHRva2VuIHN0b3JlOlwiLFxuICAgICAgICAgICAgICAgIGVycm9yXG4gICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IHRydWUgfSk7IC8vIFN0aWxsIHJldHVybiBzdWNjZXNzIGFzIGF1dGggd29ya2VkXG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWNhdGlvbiBmYWlsZWRcIik7XG4gICAgICAgICAgICBhd2FpdCBicm93c2VyLnN0b3JhZ2UubG9jYWwucmVtb3ZlKFtcbiAgICAgICAgICAgICAgXCJ0b2tlblwiLFxuICAgICAgICAgICAgICBcImlzQXV0aGVudGljYXRlZFwiLFxuICAgICAgICAgICAgICBcImhhc0FjY2Vzc1wiLFxuICAgICAgICAgICAgICBcImlzU3Vic2NyaWJlZFwiLFxuICAgICAgICAgICAgICBcInVzZXJFbWFpbFwiLFxuICAgICAgICAgICAgXSk7XG4gICAgICAgICAgICBzZW5kUmVzcG9uc2UoeyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6IFwiSW52YWxpZCB0b2tlblwiIH0pO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBUb2tlbiB2ZXJpZmljYXRpb24gZXJyb3I6XCIsIGVycm9yKTtcbiAgICAgICAgICBzZW5kUmVzcG9uc2UoeyBzdWNjZXNzOiBmYWxzZSwgZXJyb3I6IFwiVG9rZW4gdmVyaWZpY2F0aW9uIGVycm9yXCIgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAobWVzc2FnZS50eXBlID09PSBcIlZFUklGWV9BVVRIXCIpIHtcbiAgICAgIGNoZWNrQXV0aFN0YXR1cygpXG4gICAgICAgIC50aGVuKChpc0F1dGhlbnRpY2F0ZWQpID0+IHtcbiAgICAgICAgICBzZW5kUmVzcG9uc2UoeyBpc0F1dGhlbnRpY2F0ZWQgfSk7XG4gICAgICAgIH0pXG4gICAgICAgIC5jYXRjaCgoZXJyb3IpID0+IHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBFcnJvciB2ZXJpZnlpbmcgYXV0aDpcIiwgZXJyb3IpO1xuICAgICAgICAgIHNlbmRSZXNwb25zZSh7IGlzQXV0aGVudGljYXRlZDogZmFsc2UgfSk7XG4gICAgICAgIH0pO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKG1lc3NhZ2UudHlwZSA9PT0gXCJJTklUX0NPTlRFTlRfU0NSSVBUXCIpIHtcbiAgICAgIGNvbnN0IHRhYklkID0gc2VuZGVyLnRhYj8uaWQ7XG4gICAgICBpZiAodGFiSWQgJiYgIWluaXRpYWxpemVkVGFicy5oYXModGFiSWQpKSB7XG4gICAgICAgIGluaXRpYWxpemVkVGFicy5hZGQodGFiSWQpO1xuICAgICAgICBjb25zb2xlLmxvZyhgW0xvYWRGYXN0XSBUYWIgJHt0YWJJZH0gaW5pdGlhbGl6ZWQgZm9yIHRoZSBmaXJzdCB0aW1lYCk7XG4gICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IHRydWUgfSk7XG4gICAgICB9IGVsc2UgaWYgKHRhYklkKSB7XG4gICAgICAgIGNvbnNvbGUubG9nKGBbTG9hZEZhc3RdIFRhYiAke3RhYklkfSBhbHJlYWR5IGluaXRpYWxpemVkYCk7XG4gICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IHRydWUsIGFscmVhZHlJbml0aWFsaXplZDogdHJ1ZSB9KTtcbiAgICAgIH1cbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGlmIChtZXNzYWdlLnR5cGUgPT09IFwiUkVMT0FEX1BPUFVQXCIpIHtcbiAgICAgIC8vIE5vdGlmeSBhbGwgZXh0ZW5zaW9uIHBhZ2VzIHRvIHJlbG9hZFxuICAgICAgYnJvd3Nlci5ydW50aW1lLnNlbmRNZXNzYWdlKHsgdHlwZTogXCJFWFRFTlNJT05fVVBEQVRFRFwiIH0pO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICB9KTtcblxuICAvLyBDbGVhbiB1cCBpbml0aWFsaXplZCB0YWJzIHdoZW4gdGhleSdyZSBjbG9zZWRcbiAgYnJvd3Nlci50YWJzLm9uUmVtb3ZlZC5hZGRMaXN0ZW5lcigodGFiSWQpID0+IHtcbiAgICBpbml0aWFsaXplZFRhYnMuZGVsZXRlKHRhYklkKTtcbiAgICBjb25zb2xlLmxvZyhgW0xvYWRGYXN0XSBDbGVhbmVkIHVwIHRhYiAke3RhYklkfWApO1xuICB9KTtcbn0pO1xuIiwiLy8gc3JjL2luZGV4LnRzXG52YXIgX01hdGNoUGF0dGVybiA9IGNsYXNzIHtcbiAgY29uc3RydWN0b3IobWF0Y2hQYXR0ZXJuKSB7XG4gICAgaWYgKG1hdGNoUGF0dGVybiA9PT0gXCI8YWxsX3VybHM+XCIpIHtcbiAgICAgIHRoaXMuaXNBbGxVcmxzID0gdHJ1ZTtcbiAgICAgIHRoaXMucHJvdG9jb2xNYXRjaGVzID0gWy4uLl9NYXRjaFBhdHRlcm4uUFJPVE9DT0xTXTtcbiAgICAgIHRoaXMuaG9zdG5hbWVNYXRjaCA9IFwiKlwiO1xuICAgICAgdGhpcy5wYXRobmFtZU1hdGNoID0gXCIqXCI7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGdyb3VwcyA9IC8oLiopOlxcL1xcLyguKj8pKFxcLy4qKS8uZXhlYyhtYXRjaFBhdHRlcm4pO1xuICAgICAgaWYgKGdyb3VwcyA9PSBudWxsKVxuICAgICAgICB0aHJvdyBuZXcgSW52YWxpZE1hdGNoUGF0dGVybihtYXRjaFBhdHRlcm4sIFwiSW5jb3JyZWN0IGZvcm1hdFwiKTtcbiAgICAgIGNvbnN0IFtfLCBwcm90b2NvbCwgaG9zdG5hbWUsIHBhdGhuYW1lXSA9IGdyb3VwcztcbiAgICAgIHZhbGlkYXRlUHJvdG9jb2wobWF0Y2hQYXR0ZXJuLCBwcm90b2NvbCk7XG4gICAgICB2YWxpZGF0ZUhvc3RuYW1lKG1hdGNoUGF0dGVybiwgaG9zdG5hbWUpO1xuICAgICAgdmFsaWRhdGVQYXRobmFtZShtYXRjaFBhdHRlcm4sIHBhdGhuYW1lKTtcbiAgICAgIHRoaXMucHJvdG9jb2xNYXRjaGVzID0gcHJvdG9jb2wgPT09IFwiKlwiID8gW1wiaHR0cFwiLCBcImh0dHBzXCJdIDogW3Byb3RvY29sXTtcbiAgICAgIHRoaXMuaG9zdG5hbWVNYXRjaCA9IGhvc3RuYW1lO1xuICAgICAgdGhpcy5wYXRobmFtZU1hdGNoID0gcGF0aG5hbWU7XG4gICAgfVxuICB9XG4gIGluY2x1ZGVzKHVybCkge1xuICAgIGlmICh0aGlzLmlzQWxsVXJscylcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIGNvbnN0IHUgPSB0eXBlb2YgdXJsID09PSBcInN0cmluZ1wiID8gbmV3IFVSTCh1cmwpIDogdXJsIGluc3RhbmNlb2YgTG9jYXRpb24gPyBuZXcgVVJMKHVybC5ocmVmKSA6IHVybDtcbiAgICByZXR1cm4gISF0aGlzLnByb3RvY29sTWF0Y2hlcy5maW5kKChwcm90b2NvbCkgPT4ge1xuICAgICAgaWYgKHByb3RvY29sID09PSBcImh0dHBcIilcbiAgICAgICAgcmV0dXJuIHRoaXMuaXNIdHRwTWF0Y2godSk7XG4gICAgICBpZiAocHJvdG9jb2wgPT09IFwiaHR0cHNcIilcbiAgICAgICAgcmV0dXJuIHRoaXMuaXNIdHRwc01hdGNoKHUpO1xuICAgICAgaWYgKHByb3RvY29sID09PSBcImZpbGVcIilcbiAgICAgICAgcmV0dXJuIHRoaXMuaXNGaWxlTWF0Y2godSk7XG4gICAgICBpZiAocHJvdG9jb2wgPT09IFwiZnRwXCIpXG4gICAgICAgIHJldHVybiB0aGlzLmlzRnRwTWF0Y2godSk7XG4gICAgICBpZiAocHJvdG9jb2wgPT09IFwidXJuXCIpXG4gICAgICAgIHJldHVybiB0aGlzLmlzVXJuTWF0Y2godSk7XG4gICAgfSk7XG4gIH1cbiAgaXNIdHRwTWF0Y2godXJsKSB7XG4gICAgcmV0dXJuIHVybC5wcm90b2NvbCA9PT0gXCJodHRwOlwiICYmIHRoaXMuaXNIb3N0UGF0aE1hdGNoKHVybCk7XG4gIH1cbiAgaXNIdHRwc01hdGNoKHVybCkge1xuICAgIHJldHVybiB1cmwucHJvdG9jb2wgPT09IFwiaHR0cHM6XCIgJiYgdGhpcy5pc0hvc3RQYXRoTWF0Y2godXJsKTtcbiAgfVxuICBpc0hvc3RQYXRoTWF0Y2godXJsKSB7XG4gICAgaWYgKCF0aGlzLmhvc3RuYW1lTWF0Y2ggfHwgIXRoaXMucGF0aG5hbWVNYXRjaClcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBob3N0bmFtZU1hdGNoUmVnZXhzID0gW1xuICAgICAgdGhpcy5jb252ZXJ0UGF0dGVyblRvUmVnZXgodGhpcy5ob3N0bmFtZU1hdGNoKSxcbiAgICAgIHRoaXMuY29udmVydFBhdHRlcm5Ub1JlZ2V4KHRoaXMuaG9zdG5hbWVNYXRjaC5yZXBsYWNlKC9eXFwqXFwuLywgXCJcIikpXG4gICAgXTtcbiAgICBjb25zdCBwYXRobmFtZU1hdGNoUmVnZXggPSB0aGlzLmNvbnZlcnRQYXR0ZXJuVG9SZWdleCh0aGlzLnBhdGhuYW1lTWF0Y2gpO1xuICAgIHJldHVybiAhIWhvc3RuYW1lTWF0Y2hSZWdleHMuZmluZCgocmVnZXgpID0+IHJlZ2V4LnRlc3QodXJsLmhvc3RuYW1lKSkgJiYgcGF0aG5hbWVNYXRjaFJlZ2V4LnRlc3QodXJsLnBhdGhuYW1lKTtcbiAgfVxuICBpc0ZpbGVNYXRjaCh1cmwpIHtcbiAgICB0aHJvdyBFcnJvcihcIk5vdCBpbXBsZW1lbnRlZDogZmlsZTovLyBwYXR0ZXJuIG1hdGNoaW5nLiBPcGVuIGEgUFIgdG8gYWRkIHN1cHBvcnRcIik7XG4gIH1cbiAgaXNGdHBNYXRjaCh1cmwpIHtcbiAgICB0aHJvdyBFcnJvcihcIk5vdCBpbXBsZW1lbnRlZDogZnRwOi8vIHBhdHRlcm4gbWF0Y2hpbmcuIE9wZW4gYSBQUiB0byBhZGQgc3VwcG9ydFwiKTtcbiAgfVxuICBpc1Vybk1hdGNoKHVybCkge1xuICAgIHRocm93IEVycm9yKFwiTm90IGltcGxlbWVudGVkOiB1cm46Ly8gcGF0dGVybiBtYXRjaGluZy4gT3BlbiBhIFBSIHRvIGFkZCBzdXBwb3J0XCIpO1xuICB9XG4gIGNvbnZlcnRQYXR0ZXJuVG9SZWdleChwYXR0ZXJuKSB7XG4gICAgY29uc3QgZXNjYXBlZCA9IHRoaXMuZXNjYXBlRm9yUmVnZXgocGF0dGVybik7XG4gICAgY29uc3Qgc3RhcnNSZXBsYWNlZCA9IGVzY2FwZWQucmVwbGFjZSgvXFxcXFxcKi9nLCBcIi4qXCIpO1xuICAgIHJldHVybiBSZWdFeHAoYF4ke3N0YXJzUmVwbGFjZWR9JGApO1xuICB9XG4gIGVzY2FwZUZvclJlZ2V4KHN0cmluZykge1xuICAgIHJldHVybiBzdHJpbmcucmVwbGFjZSgvWy4qKz9eJHt9KCl8W1xcXVxcXFxdL2csIFwiXFxcXCQmXCIpO1xuICB9XG59O1xudmFyIE1hdGNoUGF0dGVybiA9IF9NYXRjaFBhdHRlcm47XG5NYXRjaFBhdHRlcm4uUFJPVE9DT0xTID0gW1wiaHR0cFwiLCBcImh0dHBzXCIsIFwiZmlsZVwiLCBcImZ0cFwiLCBcInVyblwiXTtcbnZhciBJbnZhbGlkTWF0Y2hQYXR0ZXJuID0gY2xhc3MgZXh0ZW5kcyBFcnJvciB7XG4gIGNvbnN0cnVjdG9yKG1hdGNoUGF0dGVybiwgcmVhc29uKSB7XG4gICAgc3VwZXIoYEludmFsaWQgbWF0Y2ggcGF0dGVybiBcIiR7bWF0Y2hQYXR0ZXJufVwiOiAke3JlYXNvbn1gKTtcbiAgfVxufTtcbmZ1bmN0aW9uIHZhbGlkYXRlUHJvdG9jb2wobWF0Y2hQYXR0ZXJuLCBwcm90b2NvbCkge1xuICBpZiAoIU1hdGNoUGF0dGVybi5QUk9UT0NPTFMuaW5jbHVkZXMocHJvdG9jb2wpICYmIHByb3RvY29sICE9PSBcIipcIilcbiAgICB0aHJvdyBuZXcgSW52YWxpZE1hdGNoUGF0dGVybihcbiAgICAgIG1hdGNoUGF0dGVybixcbiAgICAgIGAke3Byb3RvY29sfSBub3QgYSB2YWxpZCBwcm90b2NvbCAoJHtNYXRjaFBhdHRlcm4uUFJPVE9DT0xTLmpvaW4oXCIsIFwiKX0pYFxuICAgICk7XG59XG5mdW5jdGlvbiB2YWxpZGF0ZUhvc3RuYW1lKG1hdGNoUGF0dGVybiwgaG9zdG5hbWUpIHtcbiAgaWYgKGhvc3RuYW1lLmluY2x1ZGVzKFwiOlwiKSlcbiAgICB0aHJvdyBuZXcgSW52YWxpZE1hdGNoUGF0dGVybihtYXRjaFBhdHRlcm4sIGBIb3N0bmFtZSBjYW5ub3QgaW5jbHVkZSBhIHBvcnRgKTtcbiAgaWYgKGhvc3RuYW1lLmluY2x1ZGVzKFwiKlwiKSAmJiBob3N0bmFtZS5sZW5ndGggPiAxICYmICFob3N0bmFtZS5zdGFydHNXaXRoKFwiKi5cIikpXG4gICAgdGhyb3cgbmV3IEludmFsaWRNYXRjaFBhdHRlcm4oXG4gICAgICBtYXRjaFBhdHRlcm4sXG4gICAgICBgSWYgdXNpbmcgYSB3aWxkY2FyZCAoKiksIGl0IG11c3QgZ28gYXQgdGhlIHN0YXJ0IG9mIHRoZSBob3N0bmFtZWBcbiAgICApO1xufVxuZnVuY3Rpb24gdmFsaWRhdGVQYXRobmFtZShtYXRjaFBhdHRlcm4sIHBhdGhuYW1lKSB7XG4gIHJldHVybjtcbn1cbmV4cG9ydCB7XG4gIEludmFsaWRNYXRjaFBhdHRlcm4sXG4gIE1hdGNoUGF0dGVyblxufTtcbiJdLCJuYW1lcyI6WyJicm93c2VyIiwiX2Jyb3dzZXIiLCJmcmVlemUiLCJzZWFsIiwiYXBwbHkiLCJjb25zdHJ1Y3QiLCJnZXRHbG9iYWwiLCJfY3JlYXRlVHJ1c3RlZFR5cGVzUG9saWN5IiwiaHRtbCIsIl9jcmVhdGVIb29rc01hcCIsIndpbmRvdyIsIk1VU1RBQ0hFX0VYUFIiLCJFUkJfRVhQUiIsIlRNUExJVF9FWFBSIiwiREFUQV9BVFRSIiwiQVJJQV9BVFRSIiwiSVNfU0NSSVBUX09SX0RBVEEiLCJBVFRSX1dISVRFU1BBQ0UiLCJDVVNUT01fRUxFTUVOVCIsImlzUmVnZXhPckZ1bmN0aW9uIiwiX3BhcnNlQ29uZmlnIiwiX2NoZWNrVmFsaWROYW1lc3BhY2UiLCJfZm9yY2VSZW1vdmUiLCJfcmVtb3ZlQXR0cmlidXRlIiwiX2luaXREb2N1bWVudCIsIl9jcmVhdGVOb2RlSXRlcmF0b3IiLCJfaXNDbG9iYmVyZWQiLCJfaXNOb2RlIiwiaG9va3MiLCJfc2FuaXRpemVFbGVtZW50cyIsIl9pc1ZhbGlkQXR0cmlidXRlIiwiX2lzQmFzaWNDdXN0b21FbGVtZW50IiwiX3Nhbml0aXplQXR0cmlidXRlcyIsIl9zYW5pdGl6ZVNoYWRvd0RPTSIsIkRPTVB1cmlmeSIsInJlc3VsdCIsIl9hIiwiX2IiXSwibWFwcGluZ3MiOiI7OztBQUFPLFdBQVMsaUJBQWlCLEtBQUs7QUFDcEMsUUFBSSxPQUFPLFFBQVEsT0FBTyxRQUFRLFdBQVksUUFBTyxFQUFFLE1BQU0sSUFBSztBQUNsRSxXQUFPO0FBQUEsRUFDVDtBQ0ZPLFFBQU1BLGNBQVUsc0JBQVcsWUFBWCxtQkFBb0IsWUFBcEIsbUJBQTZCLE1BQ2hELFdBQVcsVUFDWCxXQUFXO0FDRlIsUUFBTSxVQUFVQztBQ0dWLFFBQUEsVUFBVTtBQUVoQixRQUFNLFNBQVM7QUFBQTtBQUFBLElBRXBCLFNBQXlCO0FBQUEsSUFDekIsZ0JBQ0ksQ0FBQyx1QkFBdUI7QUFBQSxJQUU1QixPQUFPO0FBQUEsSUFDUCxNQUFNO0FBQUEsTUFDSixtQkFBbUI7QUFBQSxNQUNuQixpQkFBaUIsS0FBSyxLQUFLO0FBQUE7QUFBQSxJQUFBO0FBQUEsRUFFL0I7O0FDRUEsaUJBQXNCLFlBQVksT0FBaUM7QUFDakUsVUFBTSxjQUFjO0FBQ3BCLFVBQU0sY0FBYztBQUVwQixRQUFJLFVBQVU7QUFFZCxXQUFPLFVBQVUsYUFBYTtBQUN4QixVQUFBO0FBQ00sZ0JBQUE7QUFBQSxVQUNOLHNEQUNFLFVBQVUsQ0FDWixJQUFJLFdBQVc7QUFBQSxRQUNqQjtBQUNBLGNBQU0sV0FBVyxNQUFNLE1BQU0sR0FBRyxPQUFPLE9BQU8sY0FBYztBQUFBLFVBQzFELFFBQVE7QUFBQSxVQUNSLFNBQVM7QUFBQSxZQUNQLGdCQUFnQjtBQUFBLFlBQ2hCLFFBQVE7QUFBQSxZQUNSLGVBQWU7QUFBQTtBQUFBLFlBRWYsaUJBQWlCO0FBQUEsVUFDbkI7QUFBQTtBQUFBLFVBRUEsYUFBYTtBQUFBO0FBQUEsVUFFYixPQUFPO0FBQUE7QUFBQSxVQUVQLE1BQU07QUFBQSxRQUFBLENBQ1A7QUFFSyxjQUFBLE9BQU8sTUFBTSxTQUFTLEtBQUs7QUFDekIsZ0JBQUEsSUFBSSwyQ0FBMkMsSUFBSTtBQUV2RCxZQUFBLENBQUMsU0FBUyxJQUFJO0FBQ1Isa0JBQUEsTUFBTSx5Q0FBeUMsSUFBSTtBQUNwRCxpQkFBQTtBQUFBLFFBQUE7QUFJVCxjQUFNLFVBQVUsQ0FBQyxFQUFFLEtBQUssVUFBVSxLQUFLO0FBRXZDLFlBQUksU0FBUztBQUNYLGtCQUFRLElBQUksd0NBQXdDO0FBQzlDLGdCQUFBLE9BQU8sUUFBUSxNQUFNLElBQUk7QUFBQSxZQUM3QixpQkFBaUI7QUFBQSxZQUNqQjtBQUFBLFlBQ0EsV0FBVyxLQUFLLFNBQVM7QUFBQSxZQUN6QixXQUFXO0FBQUEsVUFBQSxDQUNaO0FBR0QsaUJBQU8sUUFBUSxZQUFZO0FBQUEsWUFDekIsTUFBTTtBQUFBLFlBQ04saUJBQWlCO0FBQUEsVUFBQSxDQUNsQjtBQUVNLGlCQUFBO0FBQUEsUUFBQTtBQUdELGdCQUFBO0FBQUEsVUFDTjtBQUFBLFVBQ0E7QUFBQSxRQUNGO0FBQ08sZUFBQTtBQUFBLGVBQ0EsT0FBTztBQUNkO0FBQ1EsZ0JBQUE7QUFBQSxVQUNOLGdEQUFnRCxPQUFPLElBQUksV0FBVztBQUFBLFVBQ3RFO0FBQUEsUUFDRjtBQUdBLFlBQUksaUJBQWlCLGFBQWEsTUFBTSxZQUFZLG1CQUFtQjtBQUNyRSxrQkFBUSxJQUFJLGtEQUFrRDtBQUN0RCxrQkFBQTtBQUFBLFlBQ047QUFBQSxVQUNGO0FBQ1Esa0JBQUE7QUFBQSxZQUNOO0FBQUEsVUFDRjtBQUNRLGtCQUFBO0FBQUEsWUFDTjtBQUFBLFVBQ0Y7QUFBQSxRQUFBO0FBR0YsWUFBSSxXQUFXLGFBQWE7QUFDMUIsa0JBQVEsTUFBTSwyQ0FBMkM7QUFDbEQsaUJBQUE7QUFBQSxRQUFBO0FBSVQsY0FBTSxJQUFJO0FBQUEsVUFBUSxDQUFDLFlBQ2pCLFdBQVcsU0FBUyxjQUFjLEtBQUssSUFBSSxHQUFHLFVBQVUsQ0FBQyxDQUFDO0FBQUEsUUFDNUQ7QUFBQSxNQUFBO0FBQUEsSUFDRjtBQUdLLFdBQUE7QUFBQSxFQUNUO0FBRUEsaUJBQXNCLGtCQUFvQztBQUNwRCxRQUFBO0FBQ0YsY0FBUSxJQUFJLG9DQUFvQztBQUMxQyxZQUFBLFFBQVEsTUFBTSxhQUFhO0FBRTdCLFVBQUEsQ0FBQyxNQUFNLE9BQU87QUFDaEIsZ0JBQVEsSUFBSSxnQ0FBZ0M7QUFDckMsZUFBQTtBQUFBLE1BQUE7QUFHTCxVQUFBLENBQUMsTUFBTSxpQkFBaUI7QUFDMUIsY0FBTSxVQUFVLE1BQU0sWUFBWSxNQUFNLEtBQUs7QUFDN0MsZ0JBQVEsSUFBSSwyQkFBMkIsRUFBRSxRQUFBLENBQVM7QUFFbEQsZUFBTyxRQUFRLFlBQVk7QUFBQSxVQUN6QixNQUFNO0FBQUEsVUFDTixpQkFBaUI7QUFBQSxRQUFBLENBQ2xCO0FBRUQsWUFBSSxDQUFDLFNBQVM7QUFDWixnQkFBTSxlQUFlO0FBQUEsUUFBQTtBQUdoQixlQUFBO0FBQUEsTUFBQTtBQUdGLGFBQUE7QUFBQSxhQUNBLE9BQU87QUFDTixjQUFBLE1BQU0sdUNBQXVDLEtBQUs7QUFDMUQsWUFBTSxlQUFlO0FBQ2QsYUFBQTtBQUFBLElBQUE7QUFBQSxFQUVYO0FBRXNCLGlCQUFBLHNCQUNwQixxQkFBOEIsT0FDWjtBQUNkLFFBQUE7QUFDRixjQUFRLElBQUksd0NBQXdDO0FBQzlDLFlBQUEsUUFBUSxNQUFNLGFBQWE7QUFHakMsVUFBSSxNQUFNLE9BQU87QUFDZixnQkFBUSxJQUFJLDZDQUE2QztBQUN6RCxjQUFNLFVBQVUsTUFBTSxZQUFZLE1BQU0sS0FBSztBQUM3QyxZQUFJLFNBQVM7QUFDSixpQkFBQTtBQUFBLFFBQUE7QUFBQSxNQUNUO0FBSUYsVUFBSSxvQkFBb0I7QUFDdEIsZ0JBQVEsSUFBSSx5REFBeUQ7QUFDL0QsY0FBQSxjQUFjLEdBQUcsT0FBTyxPQUFPO0FBQ3JDLGNBQU0sT0FBTyxLQUFLLE9BQU8sRUFBRSxLQUFLLGFBQWE7QUFBQSxNQUFBLE9BQ3hDO0FBQ0wsZ0JBQVEsSUFBSSxrREFBa0Q7QUFBQSxNQUFBO0FBSWhFLFlBQU0sZUFBZTtBQUNkLGFBQUE7QUFBQSxhQUNBLE9BQU87QUFDTixjQUFBLE1BQU0sb0NBQW9DLEtBQUs7QUFDaEQsYUFBQTtBQUFBLElBQUE7QUFBQSxFQUVYO0FBRUEsaUJBQXNCLGVBQW1DO0FBQ25ELFFBQUE7QUFDRixZQUFNLFFBQVEsTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJO0FBQUEsUUFDM0M7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxNQUFBLENBQ0Q7QUFFTSxhQUFBO0FBQUEsUUFDTCxpQkFBaUIsQ0FBQyxDQUFDLE1BQU07QUFBQSxRQUN6QixPQUFPLE1BQU0sU0FBUztBQUFBLFFBQ3RCLFdBQVcsTUFBTTtBQUFBLFFBQ2pCLFdBQVcsQ0FBQyxDQUFDLE1BQU07QUFBQSxNQUNyQjtBQUFBLGFBQ08sT0FBTztBQUNOLGNBQUEsTUFBTSx3Q0FBd0MsS0FBSztBQUNwRCxhQUFBO0FBQUEsUUFDTCxpQkFBaUI7QUFBQSxRQUNqQixPQUFPO0FBQUEsUUFDUCxXQUFXO0FBQUEsTUFDYjtBQUFBLElBQUE7QUFBQSxFQUVKO0FBRUEsaUJBQXNCLGlCQUFnQztBQUNoRCxRQUFBO0FBQ0ksWUFBQSxPQUFPLFFBQVEsTUFBTSxPQUFPO0FBQUEsUUFDaEM7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxNQUFBLENBQ0Q7QUFDRCxhQUFPLFFBQVEsWUFBWTtBQUFBLFFBQ3pCLE1BQU07QUFBQSxRQUNOLGlCQUFpQjtBQUFBLE1BQUEsQ0FDbEI7QUFBQSxhQUNNLE9BQU87QUFDTixjQUFBLE1BQU0seUNBQXlDLEtBQUs7QUFBQSxJQUFBO0FBQUEsRUFFaEU7O0VDbk9BO0FBRUEsUUFBTTtBQUFBLElBQ0o7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsRUFDRixJQUFJO0FBQ0osTUFBSTtBQUFBLElBQ0Y7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLEVBQ0YsSUFBSTtBQUNKLE1BQUk7QUFBQSxJQUNGO0FBQUEsSUFDQTtBQUFBLEVBQ0YsSUFBSSxPQUFPLFlBQVksZUFBZTtBQUN0QyxNQUFJLENBQUMsUUFBUTtBQUNYLGFBQVMsU0FBU0MsUUFBTyxHQUFHO0FBQzFCLGFBQU87QUFBQSxJQUNSO0FBQUEsRUFDSDtBQUNBLE1BQUksQ0FBQyxNQUFNO0FBQ1QsV0FBTyxTQUFTQyxNQUFLLEdBQUc7QUFDdEIsYUFBTztBQUFBLElBQ1I7QUFBQSxFQUNIO0FBQ0EsTUFBSSxDQUFDLE9BQU87QUFDVixZQUFRLFNBQVNDLE9BQU0sS0FBSyxXQUFXLE1BQU07QUFDM0MsYUFBTyxJQUFJLE1BQU0sV0FBVyxJQUFJO0FBQUEsSUFDakM7QUFBQSxFQUNIO0FBQ0EsTUFBSSxDQUFDLFdBQVc7QUFDZCxnQkFBWSxTQUFTQyxXQUFVLE1BQU0sTUFBTTtBQUN6QyxhQUFPLElBQUksS0FBSyxHQUFHLElBQUk7QUFBQSxJQUN4QjtBQUFBLEVBQ0g7QUFDQSxRQUFNLGVBQWUsUUFBUSxNQUFNLFVBQVUsT0FBTztBQUNwRCxRQUFNLG1CQUFtQixRQUFRLE1BQU0sVUFBVSxXQUFXO0FBQzVELFFBQU0sV0FBVyxRQUFRLE1BQU0sVUFBVSxHQUFHO0FBQzVDLFFBQU0sWUFBWSxRQUFRLE1BQU0sVUFBVSxJQUFJO0FBQzlDLFFBQU0sY0FBYyxRQUFRLE1BQU0sVUFBVSxNQUFNO0FBQ2xELFFBQU0sb0JBQW9CLFFBQVEsT0FBTyxVQUFVLFdBQVc7QUFDOUQsUUFBTSxpQkFBaUIsUUFBUSxPQUFPLFVBQVUsUUFBUTtBQUN4RCxRQUFNLGNBQWMsUUFBUSxPQUFPLFVBQVUsS0FBSztBQUNsRCxRQUFNLGdCQUFnQixRQUFRLE9BQU8sVUFBVSxPQUFPO0FBQ3RELFFBQU0sZ0JBQWdCLFFBQVEsT0FBTyxVQUFVLE9BQU87QUFDdEQsUUFBTSxhQUFhLFFBQVEsT0FBTyxVQUFVLElBQUk7QUFDaEQsUUFBTSx1QkFBdUIsUUFBUSxPQUFPLFVBQVUsY0FBYztBQUNwRSxRQUFNLGFBQWEsUUFBUSxPQUFPLFVBQVUsSUFBSTtBQUNoRCxRQUFNLGtCQUFrQixZQUFZLFNBQVM7QUFPN0MsV0FBUyxRQUFRLE1BQU07QUFDckIsV0FBTyxTQUFVLFNBQVM7QUFDeEIsVUFBSSxtQkFBbUIsUUFBUTtBQUM3QixnQkFBUSxZQUFZO0FBQUEsTUFDMUI7QUFDSSxlQUFTLE9BQU8sVUFBVSxRQUFRLE9BQU8sSUFBSSxNQUFNLE9BQU8sSUFBSSxPQUFPLElBQUksQ0FBQyxHQUFHLE9BQU8sR0FBRyxPQUFPLE1BQU0sUUFBUTtBQUMxRyxhQUFLLE9BQU8sQ0FBQyxJQUFJLFVBQVUsSUFBSTtBQUFBLE1BQ3JDO0FBQ0ksYUFBTyxNQUFNLE1BQU0sU0FBUyxJQUFJO0FBQUEsSUFDakM7QUFBQSxFQUNIO0FBT0EsV0FBUyxZQUFZLE1BQU07QUFDekIsV0FBTyxXQUFZO0FBQ2pCLGVBQVMsUUFBUSxVQUFVLFFBQVEsT0FBTyxJQUFJLE1BQU0sS0FBSyxHQUFHLFFBQVEsR0FBRyxRQUFRLE9BQU8sU0FBUztBQUM3RixhQUFLLEtBQUssSUFBSSxVQUFVLEtBQUs7QUFBQSxNQUNuQztBQUNJLGFBQU8sVUFBVSxNQUFNLElBQUk7QUFBQSxJQUM1QjtBQUFBLEVBQ0g7QUFTQSxXQUFTLFNBQVMsS0FBSyxPQUFPO0FBQzVCLFFBQUksb0JBQW9CLFVBQVUsU0FBUyxLQUFLLFVBQVUsQ0FBQyxNQUFNLFNBQVksVUFBVSxDQUFDLElBQUk7QUFDNUYsUUFBSSxnQkFBZ0I7QUFJbEIscUJBQWUsS0FBSyxJQUFJO0FBQUEsSUFDNUI7QUFDRSxRQUFJLElBQUksTUFBTTtBQUNkLFdBQU8sS0FBSztBQUNWLFVBQUksVUFBVSxNQUFNLENBQUM7QUFDckIsVUFBSSxPQUFPLFlBQVksVUFBVTtBQUMvQixjQUFNLFlBQVksa0JBQWtCLE9BQU87QUFDM0MsWUFBSSxjQUFjLFNBQVM7QUFFekIsY0FBSSxDQUFDLFNBQVMsS0FBSyxHQUFHO0FBQ3BCLGtCQUFNLENBQUMsSUFBSTtBQUFBLFVBQ3JCO0FBQ1Esb0JBQVU7QUFBQSxRQUNsQjtBQUFBLE1BQ0E7QUFDSSxVQUFJLE9BQU8sSUFBSTtBQUFBLElBQ25CO0FBQ0UsV0FBTztBQUFBLEVBQ1Q7QUFPQSxXQUFTLFdBQVcsT0FBTztBQUN6QixhQUFTLFFBQVEsR0FBRyxRQUFRLE1BQU0sUUFBUSxTQUFTO0FBQ2pELFlBQU0sa0JBQWtCLHFCQUFxQixPQUFPLEtBQUs7QUFDekQsVUFBSSxDQUFDLGlCQUFpQjtBQUNwQixjQUFNLEtBQUssSUFBSTtBQUFBLE1BQ3JCO0FBQUEsSUFDQTtBQUNFLFdBQU87QUFBQSxFQUNUO0FBT0EsV0FBUyxNQUFNLFFBQVE7QUFDckIsVUFBTSxZQUFZLE9BQU8sSUFBSTtBQUM3QixlQUFXLENBQUMsVUFBVSxLQUFLLEtBQUssUUFBUSxNQUFNLEdBQUc7QUFDL0MsWUFBTSxrQkFBa0IscUJBQXFCLFFBQVEsUUFBUTtBQUM3RCxVQUFJLGlCQUFpQjtBQUNuQixZQUFJLE1BQU0sUUFBUSxLQUFLLEdBQUc7QUFDeEIsb0JBQVUsUUFBUSxJQUFJLFdBQVcsS0FBSztBQUFBLFFBQzlDLFdBQWlCLFNBQVMsT0FBTyxVQUFVLFlBQVksTUFBTSxnQkFBZ0IsUUFBUTtBQUM3RSxvQkFBVSxRQUFRLElBQUksTUFBTSxLQUFLO0FBQUEsUUFDekMsT0FBYTtBQUNMLG9CQUFVLFFBQVEsSUFBSTtBQUFBLFFBQzlCO0FBQUEsTUFDQTtBQUFBLElBQ0E7QUFDRSxXQUFPO0FBQUEsRUFDVDtBQVFBLFdBQVMsYUFBYSxRQUFRLE1BQU07QUFDbEMsV0FBTyxXQUFXLE1BQU07QUFDdEIsWUFBTSxPQUFPLHlCQUF5QixRQUFRLElBQUk7QUFDbEQsVUFBSSxNQUFNO0FBQ1IsWUFBSSxLQUFLLEtBQUs7QUFDWixpQkFBTyxRQUFRLEtBQUssR0FBRztBQUFBLFFBQy9CO0FBQ00sWUFBSSxPQUFPLEtBQUssVUFBVSxZQUFZO0FBQ3BDLGlCQUFPLFFBQVEsS0FBSyxLQUFLO0FBQUEsUUFDakM7QUFBQSxNQUNBO0FBQ0ksZUFBUyxlQUFlLE1BQU07QUFBQSxJQUNsQztBQUNFLGFBQVMsZ0JBQWdCO0FBQ3ZCLGFBQU87QUFBQSxJQUNYO0FBQ0UsV0FBTztBQUFBLEVBQ1Q7QUFFQSxRQUFNLFNBQVMsT0FBTyxDQUFDLEtBQUssUUFBUSxXQUFXLFdBQVcsUUFBUSxXQUFXLFNBQVMsU0FBUyxLQUFLLE9BQU8sT0FBTyxPQUFPLFNBQVMsY0FBYyxRQUFRLE1BQU0sVUFBVSxVQUFVLFdBQVcsVUFBVSxRQUFRLFFBQVEsT0FBTyxZQUFZLFdBQVcsUUFBUSxZQUFZLE1BQU0sYUFBYSxPQUFPLFdBQVcsT0FBTyxVQUFVLE9BQU8sT0FBTyxNQUFNLE1BQU0sV0FBVyxNQUFNLFlBQVksY0FBYyxVQUFVLFFBQVEsVUFBVSxRQUFRLE1BQU0sTUFBTSxNQUFNLE1BQU0sTUFBTSxNQUFNLFFBQVEsVUFBVSxVQUFVLE1BQU0sUUFBUSxLQUFLLE9BQU8sU0FBUyxPQUFPLE9BQU8sU0FBUyxVQUFVLE1BQU0sUUFBUSxPQUFPLFFBQVEsV0FBVyxRQUFRLFlBQVksU0FBUyxPQUFPLFFBQVEsTUFBTSxZQUFZLFVBQVUsVUFBVSxLQUFLLFdBQVcsT0FBTyxZQUFZLEtBQUssTUFBTSxNQUFNLFFBQVEsS0FBSyxRQUFRLFdBQVcsVUFBVSxVQUFVLFNBQVMsVUFBVSxVQUFVLFFBQVEsVUFBVSxVQUFVLFNBQVMsT0FBTyxXQUFXLE9BQU8sU0FBUyxTQUFTLE1BQU0sWUFBWSxZQUFZLFNBQVMsTUFBTSxTQUFTLFFBQVEsTUFBTSxTQUFTLE1BQU0sS0FBSyxNQUFNLE9BQU8sU0FBUyxLQUFLLENBQUM7QUFDLytCLFFBQU0sUUFBUSxPQUFPLENBQUMsT0FBTyxLQUFLLFlBQVksZUFBZSxnQkFBZ0IsZ0JBQWdCLGlCQUFpQixvQkFBb0IsVUFBVSxZQUFZLFFBQVEsUUFBUSxXQUFXLFVBQVUsUUFBUSxLQUFLLFNBQVMsWUFBWSxTQUFTLFNBQVMsUUFBUSxrQkFBa0IsVUFBVSxRQUFRLFlBQVksU0FBUyxRQUFRLFdBQVcsV0FBVyxZQUFZLGtCQUFrQixRQUFRLFFBQVEsU0FBUyxVQUFVLFVBQVUsUUFBUSxZQUFZLFNBQVMsUUFBUSxTQUFTLFFBQVEsT0FBTyxDQUFDO0FBQ3pkLFFBQU0sYUFBYSxPQUFPLENBQUMsV0FBVyxpQkFBaUIsdUJBQXVCLGVBQWUsb0JBQW9CLHFCQUFxQixxQkFBcUIsa0JBQWtCLGdCQUFnQixXQUFXLFdBQVcsV0FBVyxXQUFXLFdBQVcsa0JBQWtCLFdBQVcsV0FBVyxlQUFlLGdCQUFnQixZQUFZLGdCQUFnQixzQkFBc0IsZUFBZSxVQUFVLGNBQWMsQ0FBQztBQUtyWixRQUFNLGdCQUFnQixPQUFPLENBQUMsV0FBVyxpQkFBaUIsVUFBVSxXQUFXLGFBQWEsb0JBQW9CLGtCQUFrQixpQkFBaUIsaUJBQWlCLGlCQUFpQixTQUFTLGFBQWEsUUFBUSxnQkFBZ0IsYUFBYSxXQUFXLGlCQUFpQixVQUFVLE9BQU8sY0FBYyxXQUFXLEtBQUssQ0FBQztBQUM1VCxRQUFNLFdBQVcsT0FBTyxDQUFDLFFBQVEsWUFBWSxVQUFVLFdBQVcsU0FBUyxVQUFVLE1BQU0sY0FBYyxpQkFBaUIsTUFBTSxNQUFNLFNBQVMsV0FBVyxZQUFZLFNBQVMsUUFBUSxNQUFNLFVBQVUsU0FBUyxVQUFVLFFBQVEsUUFBUSxXQUFXLFVBQVUsT0FBTyxTQUFTLE9BQU8sVUFBVSxjQUFjLGFBQWEsQ0FBQztBQUc1VCxRQUFNLG1CQUFtQixPQUFPLENBQUMsV0FBVyxlQUFlLGNBQWMsWUFBWSxhQUFhLFdBQVcsV0FBVyxVQUFVLFVBQVUsU0FBUyxhQUFhLGNBQWMsa0JBQWtCLGVBQWUsTUFBTSxDQUFDO0FBQ3hOLFFBQU0sT0FBTyxPQUFPLENBQUMsT0FBTyxDQUFDO0FBRTdCLFFBQU0sT0FBTyxPQUFPLENBQUMsVUFBVSxVQUFVLFNBQVMsT0FBTyxrQkFBa0IsZ0JBQWdCLHdCQUF3QixZQUFZLGNBQWMsV0FBVyxVQUFVLFdBQVcsZUFBZSxlQUFlLFdBQVcsUUFBUSxTQUFTLFNBQVMsU0FBUyxRQUFRLFdBQVcsWUFBWSxnQkFBZ0IsVUFBVSxlQUFlLFlBQVksWUFBWSxXQUFXLE9BQU8sWUFBWSwyQkFBMkIseUJBQXlCLFlBQVksYUFBYSxXQUFXLGdCQUFnQixRQUFRLE9BQU8sV0FBVyxVQUFVLFVBQVUsUUFBUSxRQUFRLFlBQVksTUFBTSxhQUFhLGFBQWEsU0FBUyxRQUFRLFNBQVMsUUFBUSxRQUFRLFdBQVcsUUFBUSxPQUFPLE9BQU8sYUFBYSxTQUFTLFVBQVUsT0FBTyxhQUFhLFlBQVksU0FBUyxRQUFRLFNBQVMsV0FBVyxjQUFjLFVBQVUsUUFBUSxXQUFXLFdBQVcsZUFBZSxlQUFlLFdBQVcsaUJBQWlCLHVCQUF1QixVQUFVLFdBQVcsV0FBVyxjQUFjLFlBQVksT0FBTyxZQUFZLE9BQU8sWUFBWSxRQUFRLFFBQVEsV0FBVyxjQUFjLFNBQVMsWUFBWSxTQUFTLFFBQVEsU0FBUyxRQUFRLFdBQVcsU0FBUyxPQUFPLFVBQVUsUUFBUSxTQUFTLFdBQVcsWUFBWSxTQUFTLGFBQWEsUUFBUSxVQUFVLFVBQVUsU0FBUyxTQUFTLFFBQVEsU0FBUyxNQUFNLENBQUM7QUFDenVDLFFBQU0sTUFBTSxPQUFPLENBQUMsaUJBQWlCLGNBQWMsWUFBWSxzQkFBc0IsYUFBYSxVQUFVLGlCQUFpQixpQkFBaUIsV0FBVyxpQkFBaUIsa0JBQWtCLFNBQVMsUUFBUSxNQUFNLFNBQVMsUUFBUSxpQkFBaUIsYUFBYSxhQUFhLFNBQVMsdUJBQXVCLCtCQUErQixpQkFBaUIsbUJBQW1CLE1BQU0sTUFBTSxLQUFLLE1BQU0sTUFBTSxtQkFBbUIsYUFBYSxXQUFXLFdBQVcsT0FBTyxZQUFZLGFBQWEsT0FBTyxZQUFZLFFBQVEsZ0JBQWdCLGFBQWEsVUFBVSxlQUFlLGVBQWUsaUJBQWlCLGVBQWUsYUFBYSxvQkFBb0IsZ0JBQWdCLGNBQWMsZ0JBQWdCLGVBQWUsTUFBTSxNQUFNLE1BQU0sTUFBTSxjQUFjLFlBQVksaUJBQWlCLHFCQUFxQixVQUFVLFFBQVEsTUFBTSxtQkFBbUIsTUFBTSxPQUFPLGFBQWEsS0FBSyxNQUFNLE1BQU0sTUFBTSxNQUFNLFdBQVcsYUFBYSxjQUFjLFlBQVksUUFBUSxnQkFBZ0Isa0JBQWtCLGdCQUFnQixvQkFBb0Isa0JBQWtCLFNBQVMsY0FBYyxjQUFjLGdCQUFnQixnQkFBZ0IsZUFBZSxlQUFlLG9CQUFvQixhQUFhLE9BQU8sUUFBUSxTQUFTLFVBQVUsUUFBUSxPQUFPLFFBQVEsY0FBYyxVQUFVLFlBQVksV0FBVyxTQUFTLFVBQVUsZUFBZSxVQUFVLFlBQVksZUFBZSxRQUFRLGNBQWMsdUJBQXVCLG9CQUFvQixnQkFBZ0IsVUFBVSxpQkFBaUIsdUJBQXVCLGtCQUFrQixLQUFLLE1BQU0sTUFBTSxVQUFVLFFBQVEsUUFBUSxlQUFlLGFBQWEsV0FBVyxVQUFVLFVBQVUsU0FBUyxRQUFRLG1CQUFtQixTQUFTLG9CQUFvQixvQkFBb0IsZ0JBQWdCLGVBQWUsZ0JBQWdCLGVBQWUsY0FBYyxnQkFBZ0Isb0JBQW9CLHFCQUFxQixrQkFBa0IsbUJBQW1CLHFCQUFxQixrQkFBa0IsVUFBVSxnQkFBZ0IsU0FBUyxnQkFBZ0Isa0JBQWtCLFlBQVksZUFBZSxXQUFXLFdBQVcsYUFBYSxvQkFBb0IsZUFBZSxtQkFBbUIsa0JBQWtCLGNBQWMsUUFBUSxNQUFNLE1BQU0sV0FBVyxVQUFVLFdBQVcsY0FBYyxXQUFXLGNBQWMsaUJBQWlCLGlCQUFpQixTQUFTLGdCQUFnQixRQUFRLGdCQUFnQixvQkFBb0Isb0JBQW9CLEtBQUssTUFBTSxNQUFNLFNBQVMsS0FBSyxNQUFNLE1BQU0sS0FBSyxZQUFZLENBQUM7QUFDLzBFLFFBQU0sU0FBUyxPQUFPLENBQUMsVUFBVSxlQUFlLFNBQVMsWUFBWSxTQUFTLGdCQUFnQixlQUFlLGNBQWMsY0FBYyxTQUFTLE9BQU8sV0FBVyxnQkFBZ0IsWUFBWSxTQUFTLFNBQVMsVUFBVSxRQUFRLE1BQU0sV0FBVyxVQUFVLGlCQUFpQixVQUFVLFVBQVUsa0JBQWtCLGFBQWEsWUFBWSxlQUFlLFdBQVcsV0FBVyxpQkFBaUIsWUFBWSxZQUFZLFFBQVEsWUFBWSxZQUFZLGNBQWMsV0FBVyxVQUFVLFVBQVUsZUFBZSxpQkFBaUIsd0JBQXdCLGFBQWEsYUFBYSxjQUFjLFlBQVksa0JBQWtCLGtCQUFrQixhQUFhLFdBQVcsU0FBUyxPQUFPLENBQUM7QUFDbnFCLFFBQU0sTUFBTSxPQUFPLENBQUMsY0FBYyxVQUFVLGVBQWUsYUFBYSxhQUFhLENBQUM7QUFHdEYsUUFBTSxnQkFBZ0IsS0FBSywyQkFBMkI7QUFDdEQsUUFBTSxXQUFXLEtBQUssdUJBQXVCO0FBQzdDLFFBQU0sY0FBYyxLQUFLLGVBQWU7QUFDeEMsUUFBTSxZQUFZLEtBQUssOEJBQThCO0FBQ3JELFFBQU0sWUFBWSxLQUFLLGdCQUFnQjtBQUN2QyxRQUFNLGlCQUFpQjtBQUFBLElBQUs7QUFBQTtBQUFBLEVBQzVCO0FBQ0EsUUFBTSxvQkFBb0IsS0FBSyx1QkFBdUI7QUFDdEQsUUFBTSxrQkFBa0I7QUFBQSxJQUFLO0FBQUE7QUFBQSxFQUM3QjtBQUNBLFFBQU0sZUFBZSxLQUFLLFNBQVM7QUFDbkMsUUFBTSxpQkFBaUIsS0FBSywwQkFBMEI7QUFFdEQsTUFBSSxjQUEyQix1QkFBTyxPQUFPO0FBQUEsSUFDM0MsV0FBVztBQUFBLElBQ1g7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxFQUNGLENBQUM7QUFJRCxRQUFNLFlBQVk7QUFBQSxJQUNoQixTQUFTO0FBQUEsSUFFVCxNQUFNO0FBQUE7QUFBQSxJQU1OLHdCQUF3QjtBQUFBLElBQ3hCLFNBQVM7QUFBQSxJQUNULFVBQVU7QUFBQSxFQUlaO0FBQ0EsUUFBTSxZQUFZLFNBQVNDLGFBQVk7QUFDckMsV0FBTyxPQUFPLFdBQVcsY0FBYyxPQUFPO0FBQUEsRUFDaEQ7QUFTQSxRQUFNLDRCQUE0QixTQUFTQywyQkFBMEIsY0FBYyxtQkFBbUI7QUFDcEcsUUFBSSxPQUFPLGlCQUFpQixZQUFZLE9BQU8sYUFBYSxpQkFBaUIsWUFBWTtBQUN2RixhQUFPO0FBQUEsSUFDWDtBQUlFLFFBQUksU0FBUztBQUNiLFVBQU0sWUFBWTtBQUNsQixRQUFJLHFCQUFxQixrQkFBa0IsYUFBYSxTQUFTLEdBQUc7QUFDbEUsZUFBUyxrQkFBa0IsYUFBYSxTQUFTO0FBQUEsSUFDckQ7QUFDRSxVQUFNLGFBQWEsZUFBZSxTQUFTLE1BQU0sU0FBUztBQUMxRCxRQUFJO0FBQ0YsYUFBTyxhQUFhLGFBQWEsWUFBWTtBQUFBLFFBQzNDLFdBQVdDLE9BQU07QUFDZixpQkFBT0E7QUFBQSxRQUNSO0FBQUEsUUFDRCxnQkFBZ0IsV0FBVztBQUN6QixpQkFBTztBQUFBLFFBQ2Y7QUFBQSxNQUNBLENBQUs7QUFBQSxJQUNGLFNBQVEsR0FBRztBQUlWLGNBQVEsS0FBSyx5QkFBeUIsYUFBYSx3QkFBd0I7QUFDM0UsYUFBTztBQUFBLElBQ1g7QUFBQSxFQUNBO0FBQ0EsUUFBTSxrQkFBa0IsU0FBU0MsbUJBQWtCO0FBQ2pELFdBQU87QUFBQSxNQUNMLHlCQUF5QixDQUFFO0FBQUEsTUFDM0IsdUJBQXVCLENBQUU7QUFBQSxNQUN6Qix3QkFBd0IsQ0FBRTtBQUFBLE1BQzFCLDBCQUEwQixDQUFFO0FBQUEsTUFDNUIsd0JBQXdCLENBQUU7QUFBQSxNQUMxQix5QkFBeUIsQ0FBRTtBQUFBLE1BQzNCLHVCQUF1QixDQUFFO0FBQUEsTUFDekIscUJBQXFCLENBQUU7QUFBQSxNQUN2Qix3QkFBd0IsQ0FBQTtBQUFBLElBQ3pCO0FBQUEsRUFDSDtBQUNBLFdBQVMsa0JBQWtCO0FBQ3pCLFFBQUlDLFVBQVMsVUFBVSxTQUFTLEtBQUssVUFBVSxDQUFDLE1BQU0sU0FBWSxVQUFVLENBQUMsSUFBSSxVQUFXO0FBQzVGLFVBQU0sWUFBWSxVQUFRLGdCQUFnQixJQUFJO0FBQzlDLGNBQVUsVUFBVTtBQUNwQixjQUFVLFVBQVUsQ0FBRTtBQUN0QixRQUFJLENBQUNBLFdBQVUsQ0FBQ0EsUUFBTyxZQUFZQSxRQUFPLFNBQVMsYUFBYSxVQUFVLFlBQVksQ0FBQ0EsUUFBTyxTQUFTO0FBR3JHLGdCQUFVLGNBQWM7QUFDeEIsYUFBTztBQUFBLElBQ1g7QUFDRSxRQUFJO0FBQUEsTUFDRjtBQUFBLElBQ0osSUFBTUE7QUFDSixVQUFNLG1CQUFtQjtBQUN6QixVQUFNLGdCQUFnQixpQkFBaUI7QUFDdkMsVUFBTTtBQUFBLE1BQ0o7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQSxlQUFlQSxRQUFPLGdCQUFnQkEsUUFBTztBQUFBLE1BQzdDO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxJQUNKLElBQU1BO0FBQ0osVUFBTSxtQkFBbUIsUUFBUTtBQUNqQyxVQUFNLFlBQVksYUFBYSxrQkFBa0IsV0FBVztBQUM1RCxVQUFNLFNBQVMsYUFBYSxrQkFBa0IsUUFBUTtBQUN0RCxVQUFNLGlCQUFpQixhQUFhLGtCQUFrQixhQUFhO0FBQ25FLFVBQU0sZ0JBQWdCLGFBQWEsa0JBQWtCLFlBQVk7QUFDakUsVUFBTSxnQkFBZ0IsYUFBYSxrQkFBa0IsWUFBWTtBQU9qRSxRQUFJLE9BQU8sd0JBQXdCLFlBQVk7QUFDN0MsWUFBTSxXQUFXLFNBQVMsY0FBYyxVQUFVO0FBQ2xELFVBQUksU0FBUyxXQUFXLFNBQVMsUUFBUSxlQUFlO0FBQ3RELG1CQUFXLFNBQVMsUUFBUTtBQUFBLE1BQ2xDO0FBQUEsSUFDQTtBQUNFLFFBQUk7QUFDSixRQUFJLFlBQVk7QUFDaEIsVUFBTTtBQUFBLE1BQ0o7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxJQUNKLElBQU07QUFDSixVQUFNO0FBQUEsTUFDSjtBQUFBLElBQ0osSUFBTTtBQUNKLFFBQUksUUFBUSxnQkFBaUI7QUFJN0IsY0FBVSxjQUFjLE9BQU8sWUFBWSxjQUFjLE9BQU8sa0JBQWtCLGNBQWMsa0JBQWtCLGVBQWUsdUJBQXVCO0FBQ3hKLFVBQU07QUFBQSxNQUNKLGVBQUFDO0FBQUEsTUFDQSxVQUFBQztBQUFBLE1BQ0EsYUFBQUM7QUFBQSxNQUNBLFdBQUFDO0FBQUEsTUFDQSxXQUFBQztBQUFBLE1BQ0EsbUJBQUFDO0FBQUEsTUFDQSxpQkFBQUM7QUFBQSxNQUNBLGdCQUFBQztBQUFBLElBQ0osSUFBTTtBQUNKLFFBQUk7QUFBQSxNQUNGLGdCQUFnQjtBQUFBLElBQ3BCLElBQU07QUFNSixRQUFJLGVBQWU7QUFDbkIsVUFBTSx1QkFBdUIsU0FBUyxDQUFFLEdBQUUsQ0FBQyxHQUFHLFFBQVEsR0FBRyxPQUFPLEdBQUcsWUFBWSxHQUFHLFVBQVUsR0FBRyxJQUFJLENBQUM7QUFFcEcsUUFBSSxlQUFlO0FBQ25CLFVBQU0sdUJBQXVCLFNBQVMsQ0FBRSxHQUFFLENBQUMsR0FBRyxNQUFNLEdBQUcsS0FBSyxHQUFHLFFBQVEsR0FBRyxHQUFHLENBQUM7QUFPOUUsUUFBSSwwQkFBMEIsT0FBTyxLQUFLLE9BQU8sTUFBTTtBQUFBLE1BQ3JELGNBQWM7QUFBQSxRQUNaLFVBQVU7QUFBQSxRQUNWLGNBQWM7QUFBQSxRQUNkLFlBQVk7QUFBQSxRQUNaLE9BQU87QUFBQSxNQUNSO0FBQUEsTUFDRCxvQkFBb0I7QUFBQSxRQUNsQixVQUFVO0FBQUEsUUFDVixjQUFjO0FBQUEsUUFDZCxZQUFZO0FBQUEsUUFDWixPQUFPO0FBQUEsTUFDUjtBQUFBLE1BQ0QsZ0NBQWdDO0FBQUEsUUFDOUIsVUFBVTtBQUFBLFFBQ1YsY0FBYztBQUFBLFFBQ2QsWUFBWTtBQUFBLFFBQ1osT0FBTztBQUFBLE1BQ2I7QUFBQSxJQUNBLENBQUcsQ0FBQztBQUVGLFFBQUksY0FBYztBQUVsQixRQUFJLGNBQWM7QUFFbEIsUUFBSSxrQkFBa0I7QUFFdEIsUUFBSSxrQkFBa0I7QUFFdEIsUUFBSSwwQkFBMEI7QUFHOUIsUUFBSSwyQkFBMkI7QUFJL0IsUUFBSSxxQkFBcUI7QUFJekIsUUFBSSxlQUFlO0FBRW5CLFFBQUksaUJBQWlCO0FBRXJCLFFBQUksYUFBYTtBQUdqQixRQUFJLGFBQWE7QUFLakIsUUFBSSxhQUFhO0FBR2pCLFFBQUksc0JBQXNCO0FBRzFCLFFBQUksc0JBQXNCO0FBSTFCLFFBQUksZUFBZTtBQWNuQixRQUFJLHVCQUF1QjtBQUMzQixVQUFNLDhCQUE4QjtBQUVwQyxRQUFJLGVBQWU7QUFHbkIsUUFBSSxXQUFXO0FBRWYsUUFBSSxlQUFlLENBQUU7QUFFckIsUUFBSSxrQkFBa0I7QUFDdEIsVUFBTSwwQkFBMEIsU0FBUyxDQUFFLEdBQUUsQ0FBQyxrQkFBa0IsU0FBUyxZQUFZLFFBQVEsaUJBQWlCLFFBQVEsVUFBVSxRQUFRLE1BQU0sTUFBTSxNQUFNLE1BQU0sU0FBUyxXQUFXLFlBQVksWUFBWSxhQUFhLFVBQVUsU0FBUyxPQUFPLFlBQVksU0FBUyxTQUFTLFNBQVMsS0FBSyxDQUFDO0FBRWhTLFFBQUksZ0JBQWdCO0FBQ3BCLFVBQU0sd0JBQXdCLFNBQVMsQ0FBRSxHQUFFLENBQUMsU0FBUyxTQUFTLE9BQU8sVUFBVSxTQUFTLE9BQU8sQ0FBQztBQUVoRyxRQUFJLHNCQUFzQjtBQUMxQixVQUFNLDhCQUE4QixTQUFTLElBQUksQ0FBQyxPQUFPLFNBQVMsT0FBTyxNQUFNLFNBQVMsUUFBUSxXQUFXLGVBQWUsUUFBUSxXQUFXLFNBQVMsU0FBUyxTQUFTLE9BQU8sQ0FBQztBQUNoTCxVQUFNLG1CQUFtQjtBQUN6QixVQUFNLGdCQUFnQjtBQUN0QixVQUFNLGlCQUFpQjtBQUV2QixRQUFJLFlBQVk7QUFDaEIsUUFBSSxpQkFBaUI7QUFFckIsUUFBSSxxQkFBcUI7QUFDekIsVUFBTSw2QkFBNkIsU0FBUyxJQUFJLENBQUMsa0JBQWtCLGVBQWUsY0FBYyxHQUFHLGNBQWM7QUFDakgsUUFBSSxpQ0FBaUMsU0FBUyxDQUFBLEdBQUksQ0FBQyxNQUFNLE1BQU0sTUFBTSxNQUFNLE9BQU8sQ0FBQztBQUNuRixRQUFJLDBCQUEwQixTQUFTLElBQUksQ0FBQyxnQkFBZ0IsQ0FBQztBQUs3RCxVQUFNLCtCQUErQixTQUFTLENBQUEsR0FBSSxDQUFDLFNBQVMsU0FBUyxRQUFRLEtBQUssUUFBUSxDQUFDO0FBRTNGLFFBQUksb0JBQW9CO0FBQ3hCLFVBQU0sK0JBQStCLENBQUMseUJBQXlCLFdBQVc7QUFDMUUsVUFBTSw0QkFBNEI7QUFDbEMsUUFBSSxvQkFBb0I7QUFFeEIsUUFBSSxTQUFTO0FBR2IsVUFBTSxjQUFjLFNBQVMsY0FBYyxNQUFNO0FBQ2pELFVBQU0sb0JBQW9CLFNBQVNDLG1CQUFrQixXQUFXO0FBQzlELGFBQU8scUJBQXFCLFVBQVUscUJBQXFCO0FBQUEsSUFDNUQ7QUFPRCxVQUFNLGVBQWUsU0FBU0MsZ0JBQWU7QUFDM0MsVUFBSSxNQUFNLFVBQVUsU0FBUyxLQUFLLFVBQVUsQ0FBQyxNQUFNLFNBQVksVUFBVSxDQUFDLElBQUksQ0FBRTtBQUNoRixVQUFJLFVBQVUsV0FBVyxLQUFLO0FBQzVCO0FBQUEsTUFDTjtBQUVJLFVBQUksQ0FBQyxPQUFPLE9BQU8sUUFBUSxVQUFVO0FBQ25DLGNBQU0sQ0FBRTtBQUFBLE1BQ2Q7QUFFSSxZQUFNLE1BQU0sR0FBRztBQUNmO0FBQUEsTUFFQSw2QkFBNkIsUUFBUSxJQUFJLGlCQUFpQixNQUFNLEtBQUssNEJBQTRCLElBQUk7QUFFckcsMEJBQW9CLHNCQUFzQiwwQkFBMEIsaUJBQWlCO0FBRXJGLHFCQUFlLHFCQUFxQixLQUFLLGNBQWMsSUFBSSxTQUFTLENBQUUsR0FBRSxJQUFJLGNBQWMsaUJBQWlCLElBQUk7QUFDL0cscUJBQWUscUJBQXFCLEtBQUssY0FBYyxJQUFJLFNBQVMsQ0FBRSxHQUFFLElBQUksY0FBYyxpQkFBaUIsSUFBSTtBQUMvRywyQkFBcUIscUJBQXFCLEtBQUssb0JBQW9CLElBQUksU0FBUyxDQUFFLEdBQUUsSUFBSSxvQkFBb0IsY0FBYyxJQUFJO0FBQzlILDRCQUFzQixxQkFBcUIsS0FBSyxtQkFBbUIsSUFBSSxTQUFTLE1BQU0sMkJBQTJCLEdBQUcsSUFBSSxtQkFBbUIsaUJBQWlCLElBQUk7QUFDaEssc0JBQWdCLHFCQUFxQixLQUFLLG1CQUFtQixJQUFJLFNBQVMsTUFBTSxxQkFBcUIsR0FBRyxJQUFJLG1CQUFtQixpQkFBaUIsSUFBSTtBQUNwSix3QkFBa0IscUJBQXFCLEtBQUssaUJBQWlCLElBQUksU0FBUyxDQUFFLEdBQUUsSUFBSSxpQkFBaUIsaUJBQWlCLElBQUk7QUFDeEgsb0JBQWMscUJBQXFCLEtBQUssYUFBYSxJQUFJLFNBQVMsQ0FBRSxHQUFFLElBQUksYUFBYSxpQkFBaUIsSUFBSSxDQUFFO0FBQzlHLG9CQUFjLHFCQUFxQixLQUFLLGFBQWEsSUFBSSxTQUFTLENBQUUsR0FBRSxJQUFJLGFBQWEsaUJBQWlCLElBQUksQ0FBRTtBQUM5RyxxQkFBZSxxQkFBcUIsS0FBSyxjQUFjLElBQUksSUFBSSxlQUFlO0FBQzlFLHdCQUFrQixJQUFJLG9CQUFvQjtBQUMxQyx3QkFBa0IsSUFBSSxvQkFBb0I7QUFDMUMsZ0NBQTBCLElBQUksMkJBQTJCO0FBQ3pELGlDQUEyQixJQUFJLDZCQUE2QjtBQUM1RCwyQkFBcUIsSUFBSSxzQkFBc0I7QUFDL0MscUJBQWUsSUFBSSxpQkFBaUI7QUFDcEMsdUJBQWlCLElBQUksa0JBQWtCO0FBQ3ZDLG1CQUFhLElBQUksY0FBYztBQUMvQiw0QkFBc0IsSUFBSSx1QkFBdUI7QUFDakQsNEJBQXNCLElBQUksdUJBQXVCO0FBQ2pELG1CQUFhLElBQUksY0FBYztBQUMvQixxQkFBZSxJQUFJLGlCQUFpQjtBQUNwQyw2QkFBdUIsSUFBSSx3QkFBd0I7QUFDbkQscUJBQWUsSUFBSSxpQkFBaUI7QUFDcEMsaUJBQVcsSUFBSSxZQUFZO0FBQzNCLHlCQUFtQixJQUFJLHNCQUFzQjtBQUM3QyxrQkFBWSxJQUFJLGFBQWE7QUFDN0IsdUNBQWlDLElBQUksa0NBQWtDO0FBQ3ZFLGdDQUEwQixJQUFJLDJCQUEyQjtBQUN6RCxnQ0FBMEIsSUFBSSwyQkFBMkIsQ0FBRTtBQUMzRCxVQUFJLElBQUksMkJBQTJCLGtCQUFrQixJQUFJLHdCQUF3QixZQUFZLEdBQUc7QUFDOUYsZ0NBQXdCLGVBQWUsSUFBSSx3QkFBd0I7QUFBQSxNQUN6RTtBQUNJLFVBQUksSUFBSSwyQkFBMkIsa0JBQWtCLElBQUksd0JBQXdCLGtCQUFrQixHQUFHO0FBQ3BHLGdDQUF3QixxQkFBcUIsSUFBSSx3QkFBd0I7QUFBQSxNQUMvRTtBQUNJLFVBQUksSUFBSSwyQkFBMkIsT0FBTyxJQUFJLHdCQUF3QixtQ0FBbUMsV0FBVztBQUNsSCxnQ0FBd0IsaUNBQWlDLElBQUksd0JBQXdCO0FBQUEsTUFDM0Y7QUFDSSxVQUFJLG9CQUFvQjtBQUN0QiwwQkFBa0I7QUFBQSxNQUN4QjtBQUNJLFVBQUkscUJBQXFCO0FBQ3ZCLHFCQUFhO0FBQUEsTUFDbkI7QUFFSSxVQUFJLGNBQWM7QUFDaEIsdUJBQWUsU0FBUyxDQUFFLEdBQUUsSUFBSTtBQUNoQyx1QkFBZSxDQUFFO0FBQ2pCLFlBQUksYUFBYSxTQUFTLE1BQU07QUFDOUIsbUJBQVMsY0FBYyxNQUFNO0FBQzdCLG1CQUFTLGNBQWMsSUFBSTtBQUFBLFFBQ25DO0FBQ00sWUFBSSxhQUFhLFFBQVEsTUFBTTtBQUM3QixtQkFBUyxjQUFjLEtBQUs7QUFDNUIsbUJBQVMsY0FBYyxHQUFHO0FBQzFCLG1CQUFTLGNBQWMsR0FBRztBQUFBLFFBQ2xDO0FBQ00sWUFBSSxhQUFhLGVBQWUsTUFBTTtBQUNwQyxtQkFBUyxjQUFjLFVBQVU7QUFDakMsbUJBQVMsY0FBYyxHQUFHO0FBQzFCLG1CQUFTLGNBQWMsR0FBRztBQUFBLFFBQ2xDO0FBQ00sWUFBSSxhQUFhLFdBQVcsTUFBTTtBQUNoQyxtQkFBUyxjQUFjLFFBQVE7QUFDL0IsbUJBQVMsY0FBYyxNQUFNO0FBQzdCLG1CQUFTLGNBQWMsR0FBRztBQUFBLFFBQ2xDO0FBQUEsTUFDQTtBQUVJLFVBQUksSUFBSSxVQUFVO0FBQ2hCLFlBQUksaUJBQWlCLHNCQUFzQjtBQUN6Qyx5QkFBZSxNQUFNLFlBQVk7QUFBQSxRQUN6QztBQUNNLGlCQUFTLGNBQWMsSUFBSSxVQUFVLGlCQUFpQjtBQUFBLE1BQzVEO0FBQ0ksVUFBSSxJQUFJLFVBQVU7QUFDaEIsWUFBSSxpQkFBaUIsc0JBQXNCO0FBQ3pDLHlCQUFlLE1BQU0sWUFBWTtBQUFBLFFBQ3pDO0FBQ00saUJBQVMsY0FBYyxJQUFJLFVBQVUsaUJBQWlCO0FBQUEsTUFDNUQ7QUFDSSxVQUFJLElBQUksbUJBQW1CO0FBQ3pCLGlCQUFTLHFCQUFxQixJQUFJLG1CQUFtQixpQkFBaUI7QUFBQSxNQUM1RTtBQUNJLFVBQUksSUFBSSxpQkFBaUI7QUFDdkIsWUFBSSxvQkFBb0IseUJBQXlCO0FBQy9DLDRCQUFrQixNQUFNLGVBQWU7QUFBQSxRQUMvQztBQUNNLGlCQUFTLGlCQUFpQixJQUFJLGlCQUFpQixpQkFBaUI7QUFBQSxNQUN0RTtBQUVJLFVBQUksY0FBYztBQUNoQixxQkFBYSxPQUFPLElBQUk7QUFBQSxNQUM5QjtBQUVJLFVBQUksZ0JBQWdCO0FBQ2xCLGlCQUFTLGNBQWMsQ0FBQyxRQUFRLFFBQVEsTUFBTSxDQUFDO0FBQUEsTUFDckQ7QUFFSSxVQUFJLGFBQWEsT0FBTztBQUN0QixpQkFBUyxjQUFjLENBQUMsT0FBTyxDQUFDO0FBQ2hDLGVBQU8sWUFBWTtBQUFBLE1BQ3pCO0FBQ0ksVUFBSSxJQUFJLHNCQUFzQjtBQUM1QixZQUFJLE9BQU8sSUFBSSxxQkFBcUIsZUFBZSxZQUFZO0FBQzdELGdCQUFNLGdCQUFnQiw2RUFBNkU7QUFBQSxRQUMzRztBQUNNLFlBQUksT0FBTyxJQUFJLHFCQUFxQixvQkFBb0IsWUFBWTtBQUNsRSxnQkFBTSxnQkFBZ0Isa0ZBQWtGO0FBQUEsUUFDaEg7QUFFTSw2QkFBcUIsSUFBSTtBQUV6QixvQkFBWSxtQkFBbUIsV0FBVyxFQUFFO0FBQUEsTUFDbEQsT0FBVztBQUVMLFlBQUksdUJBQXVCLFFBQVc7QUFDcEMsK0JBQXFCLDBCQUEwQixjQUFjLGFBQWE7QUFBQSxRQUNsRjtBQUVNLFlBQUksdUJBQXVCLFFBQVEsT0FBTyxjQUFjLFVBQVU7QUFDaEUsc0JBQVksbUJBQW1CLFdBQVcsRUFBRTtBQUFBLFFBQ3BEO0FBQUEsTUFDQTtBQUdJLFVBQUksUUFBUTtBQUNWLGVBQU8sR0FBRztBQUFBLE1BQ2hCO0FBQ0ksZUFBUztBQUFBLElBQ1Y7QUFJRCxVQUFNLGVBQWUsU0FBUyxJQUFJLENBQUMsR0FBRyxPQUFPLEdBQUcsWUFBWSxHQUFHLGFBQWEsQ0FBQztBQUM3RSxVQUFNLGtCQUFrQixTQUFTLENBQUUsR0FBRSxDQUFDLEdBQUcsVUFBVSxHQUFHLGdCQUFnQixDQUFDO0FBT3ZFLFVBQU0sdUJBQXVCLFNBQVNDLHNCQUFxQixTQUFTO0FBQ2xFLFVBQUksU0FBUyxjQUFjLE9BQU87QUFHbEMsVUFBSSxDQUFDLFVBQVUsQ0FBQyxPQUFPLFNBQVM7QUFDOUIsaUJBQVM7QUFBQSxVQUNQLGNBQWM7QUFBQSxVQUNkLFNBQVM7QUFBQSxRQUNWO0FBQUEsTUFDUDtBQUNJLFlBQU0sVUFBVSxrQkFBa0IsUUFBUSxPQUFPO0FBQ2pELFlBQU0sZ0JBQWdCLGtCQUFrQixPQUFPLE9BQU87QUFDdEQsVUFBSSxDQUFDLG1CQUFtQixRQUFRLFlBQVksR0FBRztBQUM3QyxlQUFPO0FBQUEsTUFDYjtBQUNJLFVBQUksUUFBUSxpQkFBaUIsZUFBZTtBQUkxQyxZQUFJLE9BQU8saUJBQWlCLGdCQUFnQjtBQUMxQyxpQkFBTyxZQUFZO0FBQUEsUUFDM0I7QUFJTSxZQUFJLE9BQU8saUJBQWlCLGtCQUFrQjtBQUM1QyxpQkFBTyxZQUFZLFVBQVUsa0JBQWtCLG9CQUFvQiwrQkFBK0IsYUFBYTtBQUFBLFFBQ3ZIO0FBR00sZUFBTyxRQUFRLGFBQWEsT0FBTyxDQUFDO0FBQUEsTUFDMUM7QUFDSSxVQUFJLFFBQVEsaUJBQWlCLGtCQUFrQjtBQUk3QyxZQUFJLE9BQU8saUJBQWlCLGdCQUFnQjtBQUMxQyxpQkFBTyxZQUFZO0FBQUEsUUFDM0I7QUFHTSxZQUFJLE9BQU8saUJBQWlCLGVBQWU7QUFDekMsaUJBQU8sWUFBWSxVQUFVLHdCQUF3QixhQUFhO0FBQUEsUUFDMUU7QUFHTSxlQUFPLFFBQVEsZ0JBQWdCLE9BQU8sQ0FBQztBQUFBLE1BQzdDO0FBQ0ksVUFBSSxRQUFRLGlCQUFpQixnQkFBZ0I7QUFJM0MsWUFBSSxPQUFPLGlCQUFpQixpQkFBaUIsQ0FBQyx3QkFBd0IsYUFBYSxHQUFHO0FBQ3BGLGlCQUFPO0FBQUEsUUFDZjtBQUNNLFlBQUksT0FBTyxpQkFBaUIsb0JBQW9CLENBQUMsK0JBQStCLGFBQWEsR0FBRztBQUM5RixpQkFBTztBQUFBLFFBQ2Y7QUFHTSxlQUFPLENBQUMsZ0JBQWdCLE9BQU8sTUFBTSw2QkFBNkIsT0FBTyxLQUFLLENBQUMsYUFBYSxPQUFPO0FBQUEsTUFDekc7QUFFSSxVQUFJLHNCQUFzQiwyQkFBMkIsbUJBQW1CLFFBQVEsWUFBWSxHQUFHO0FBQzdGLGVBQU87QUFBQSxNQUNiO0FBS0ksYUFBTztBQUFBLElBQ1I7QUFNRCxVQUFNLGVBQWUsU0FBU0MsY0FBYSxNQUFNO0FBQy9DLGdCQUFVLFVBQVUsU0FBUztBQUFBLFFBQzNCLFNBQVM7QUFBQSxNQUNmLENBQUs7QUFDRCxVQUFJO0FBRUYsc0JBQWMsSUFBSSxFQUFFLFlBQVksSUFBSTtBQUFBLE1BQ3JDLFNBQVEsR0FBRztBQUNWLGVBQU8sSUFBSTtBQUFBLE1BQ2pCO0FBQUEsSUFDRztBQU9ELFVBQU0sbUJBQW1CLFNBQVNDLGtCQUFpQixNQUFNLFNBQVM7QUFDaEUsVUFBSTtBQUNGLGtCQUFVLFVBQVUsU0FBUztBQUFBLFVBQzNCLFdBQVcsUUFBUSxpQkFBaUIsSUFBSTtBQUFBLFVBQ3hDLE1BQU07QUFBQSxRQUNkLENBQU87QUFBQSxNQUNGLFNBQVEsR0FBRztBQUNWLGtCQUFVLFVBQVUsU0FBUztBQUFBLFVBQzNCLFdBQVc7QUFBQSxVQUNYLE1BQU07QUFBQSxRQUNkLENBQU87QUFBQSxNQUNQO0FBQ0ksY0FBUSxnQkFBZ0IsSUFBSTtBQUU1QixVQUFJLFNBQVMsTUFBTTtBQUNqQixZQUFJLGNBQWMscUJBQXFCO0FBQ3JDLGNBQUk7QUFDRix5QkFBYSxPQUFPO0FBQUEsVUFDckIsU0FBUSxHQUFHO0FBQUEsVUFBQTtBQUFBLFFBQ3BCLE9BQWE7QUFDTCxjQUFJO0FBQ0Ysb0JBQVEsYUFBYSxNQUFNLEVBQUU7QUFBQSxVQUM5QixTQUFRLEdBQUc7QUFBQSxVQUFBO0FBQUEsUUFDcEI7QUFBQSxNQUNBO0FBQUEsSUFDRztBQU9ELFVBQU0sZ0JBQWdCLFNBQVNDLGVBQWMsT0FBTztBQUVsRCxVQUFJLE1BQU07QUFDVixVQUFJLG9CQUFvQjtBQUN4QixVQUFJLFlBQVk7QUFDZCxnQkFBUSxzQkFBc0I7QUFBQSxNQUNwQyxPQUFXO0FBRUwsY0FBTSxVQUFVLFlBQVksT0FBTyxhQUFhO0FBQ2hELDRCQUFvQixXQUFXLFFBQVEsQ0FBQztBQUFBLE1BQzlDO0FBQ0ksVUFBSSxzQkFBc0IsMkJBQTJCLGNBQWMsZ0JBQWdCO0FBRWpGLGdCQUFRLG1FQUFtRSxRQUFRO0FBQUEsTUFDekY7QUFDSSxZQUFNLGVBQWUscUJBQXFCLG1CQUFtQixXQUFXLEtBQUssSUFBSTtBQUtqRixVQUFJLGNBQWMsZ0JBQWdCO0FBQ2hDLFlBQUk7QUFDRixnQkFBTSxJQUFJLFVBQVMsRUFBRyxnQkFBZ0IsY0FBYyxpQkFBaUI7QUFBQSxRQUN0RSxTQUFRLEdBQUc7QUFBQSxRQUFBO0FBQUEsTUFDbEI7QUFFSSxVQUFJLENBQUMsT0FBTyxDQUFDLElBQUksaUJBQWlCO0FBQ2hDLGNBQU0sZUFBZSxlQUFlLFdBQVcsWUFBWSxJQUFJO0FBQy9ELFlBQUk7QUFDRixjQUFJLGdCQUFnQixZQUFZLGlCQUFpQixZQUFZO0FBQUEsUUFDOUQsU0FBUSxHQUFHO0FBQUEsUUFFbEI7QUFBQSxNQUNBO0FBQ0ksWUFBTSxPQUFPLElBQUksUUFBUSxJQUFJO0FBQzdCLFVBQUksU0FBUyxtQkFBbUI7QUFDOUIsYUFBSyxhQUFhLFNBQVMsZUFBZSxpQkFBaUIsR0FBRyxLQUFLLFdBQVcsQ0FBQyxLQUFLLElBQUk7QUFBQSxNQUM5RjtBQUVJLFVBQUksY0FBYyxnQkFBZ0I7QUFDaEMsZUFBTyxxQkFBcUIsS0FBSyxLQUFLLGlCQUFpQixTQUFTLE1BQU0sRUFBRSxDQUFDO0FBQUEsTUFDL0U7QUFDSSxhQUFPLGlCQUFpQixJQUFJLGtCQUFrQjtBQUFBLElBQy9DO0FBT0QsVUFBTSxzQkFBc0IsU0FBU0MscUJBQW9CLE1BQU07QUFDN0QsYUFBTyxtQkFBbUI7QUFBQSxRQUFLLEtBQUssaUJBQWlCO0FBQUEsUUFBTTtBQUFBO0FBQUEsUUFFM0QsV0FBVyxlQUFlLFdBQVcsZUFBZSxXQUFXLFlBQVksV0FBVyw4QkFBOEIsV0FBVztBQUFBLFFBQW9CO0FBQUEsTUFBSTtBQUFBLElBQ3hKO0FBT0QsVUFBTSxlQUFlLFNBQVNDLGNBQWEsU0FBUztBQUNsRCxhQUFPLG1CQUFtQixvQkFBb0IsT0FBTyxRQUFRLGFBQWEsWUFBWSxPQUFPLFFBQVEsZ0JBQWdCLFlBQVksT0FBTyxRQUFRLGdCQUFnQixjQUFjLEVBQUUsUUFBUSxzQkFBc0IsaUJBQWlCLE9BQU8sUUFBUSxvQkFBb0IsY0FBYyxPQUFPLFFBQVEsaUJBQWlCLGNBQWMsT0FBTyxRQUFRLGlCQUFpQixZQUFZLE9BQU8sUUFBUSxpQkFBaUIsY0FBYyxPQUFPLFFBQVEsa0JBQWtCO0FBQUEsSUFDMWI7QUFPRCxVQUFNLFVBQVUsU0FBU0MsU0FBUSxPQUFPO0FBQ3RDLGFBQU8sT0FBTyxTQUFTLGNBQWMsaUJBQWlCO0FBQUEsSUFDdkQ7QUFDRCxhQUFTLGNBQWNDLFFBQU8sYUFBYSxNQUFNO0FBQy9DLG1CQUFhQSxRQUFPLFVBQVE7QUFDMUIsYUFBSyxLQUFLLFdBQVcsYUFBYSxNQUFNLE1BQU07QUFBQSxNQUNwRCxDQUFLO0FBQUEsSUFDTDtBQVVFLFVBQU0sb0JBQW9CLFNBQVNDLG1CQUFrQixhQUFhO0FBQ2hFLFVBQUksVUFBVTtBQUVkLG9CQUFjLE1BQU0sd0JBQXdCLGFBQWEsSUFBSTtBQUU3RCxVQUFJLGFBQWEsV0FBVyxHQUFHO0FBQzdCLHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxZQUFNLFVBQVUsa0JBQWtCLFlBQVksUUFBUTtBQUV0RCxvQkFBYyxNQUFNLHFCQUFxQixhQUFhO0FBQUEsUUFDcEQ7QUFBQSxRQUNBLGFBQWE7QUFBQSxNQUNuQixDQUFLO0FBRUQsVUFBSSxZQUFZLGNBQWUsS0FBSSxDQUFDLFFBQVEsWUFBWSxpQkFBaUIsS0FBSyxXQUFXLFlBQVksWUFBWSxTQUFTLEtBQUssV0FBVyxZQUFZLFlBQVksV0FBVyxHQUFHO0FBQzlLLHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLFlBQVksYUFBYSxVQUFVLHdCQUF3QjtBQUM3RCxxQkFBYSxXQUFXO0FBQ3hCLGVBQU87QUFBQSxNQUNiO0FBRUksVUFBSSxnQkFBZ0IsWUFBWSxhQUFhLFVBQVUsV0FBVyxXQUFXLFdBQVcsWUFBWSxJQUFJLEdBQUc7QUFDekcscUJBQWEsV0FBVztBQUN4QixlQUFPO0FBQUEsTUFDYjtBQUVJLFVBQUksQ0FBQyxhQUFhLE9BQU8sS0FBSyxZQUFZLE9BQU8sR0FBRztBQUVsRCxZQUFJLENBQUMsWUFBWSxPQUFPLEtBQUssc0JBQXNCLE9BQU8sR0FBRztBQUMzRCxjQUFJLHdCQUF3Qix3QkFBd0IsVUFBVSxXQUFXLHdCQUF3QixjQUFjLE9BQU8sR0FBRztBQUN2SCxtQkFBTztBQUFBLFVBQ2pCO0FBQ1EsY0FBSSx3QkFBd0Isd0JBQXdCLFlBQVksd0JBQXdCLGFBQWEsT0FBTyxHQUFHO0FBQzdHLG1CQUFPO0FBQUEsVUFDakI7QUFBQSxRQUNBO0FBRU0sWUFBSSxnQkFBZ0IsQ0FBQyxnQkFBZ0IsT0FBTyxHQUFHO0FBQzdDLGdCQUFNLGFBQWEsY0FBYyxXQUFXLEtBQUssWUFBWTtBQUM3RCxnQkFBTSxhQUFhLGNBQWMsV0FBVyxLQUFLLFlBQVk7QUFDN0QsY0FBSSxjQUFjLFlBQVk7QUFDNUIsa0JBQU0sYUFBYSxXQUFXO0FBQzlCLHFCQUFTLElBQUksYUFBYSxHQUFHLEtBQUssR0FBRyxFQUFFLEdBQUc7QUFDeEMsb0JBQU0sYUFBYSxVQUFVLFdBQVcsQ0FBQyxHQUFHLElBQUk7QUFDaEQseUJBQVcsa0JBQWtCLFlBQVksa0JBQWtCLEtBQUs7QUFDaEUseUJBQVcsYUFBYSxZQUFZLGVBQWUsV0FBVyxDQUFDO0FBQUEsWUFDM0U7QUFBQSxVQUNBO0FBQUEsUUFDQTtBQUNNLHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLHVCQUF1QixXQUFXLENBQUMscUJBQXFCLFdBQVcsR0FBRztBQUN4RSxxQkFBYSxXQUFXO0FBQ3hCLGVBQU87QUFBQSxNQUNiO0FBRUksV0FBSyxZQUFZLGNBQWMsWUFBWSxhQUFhLFlBQVksZUFBZSxXQUFXLCtCQUErQixZQUFZLFNBQVMsR0FBRztBQUNuSixxQkFBYSxXQUFXO0FBQ3hCLGVBQU87QUFBQSxNQUNiO0FBRUksVUFBSSxzQkFBc0IsWUFBWSxhQUFhLFVBQVUsTUFBTTtBQUVqRSxrQkFBVSxZQUFZO0FBQ3RCLHFCQUFhLENBQUNsQixnQkFBZUMsV0FBVUMsWUFBVyxHQUFHLFVBQVE7QUFDM0Qsb0JBQVUsY0FBYyxTQUFTLE1BQU0sR0FBRztBQUFBLFFBQ2xELENBQU87QUFDRCxZQUFJLFlBQVksZ0JBQWdCLFNBQVM7QUFDdkMsb0JBQVUsVUFBVSxTQUFTO0FBQUEsWUFDM0IsU0FBUyxZQUFZLFVBQVM7QUFBQSxVQUN4QyxDQUFTO0FBQ0Qsc0JBQVksY0FBYztBQUFBLFFBQ2xDO0FBQUEsTUFDQTtBQUVJLG9CQUFjLE1BQU0sdUJBQXVCLGFBQWEsSUFBSTtBQUM1RCxhQUFPO0FBQUEsSUFDUjtBQVVELFVBQU0sb0JBQW9CLFNBQVNpQixtQkFBa0IsT0FBTyxRQUFRLE9BQU87QUFFekUsVUFBSSxpQkFBaUIsV0FBVyxRQUFRLFdBQVcsWUFBWSxTQUFTLFlBQVksU0FBUyxjQUFjO0FBQ3pHLGVBQU87QUFBQSxNQUNiO0FBS0ksVUFBSSxtQkFBbUIsQ0FBQyxZQUFZLE1BQU0sS0FBSyxXQUFXaEIsWUFBVyxNQUFNLEVBQUc7QUFBQSxlQUFXLG1CQUFtQixXQUFXQyxZQUFXLE1BQU0sRUFBRztBQUFBLGVBQVcsQ0FBQyxhQUFhLE1BQU0sS0FBSyxZQUFZLE1BQU0sR0FBRztBQUNsTTtBQUFBO0FBQUE7QUFBQTtBQUFBLFVBSUEsc0JBQXNCLEtBQUssTUFBTSx3QkFBd0Isd0JBQXdCLFVBQVUsV0FBVyx3QkFBd0IsY0FBYyxLQUFLLEtBQUssd0JBQXdCLHdCQUF3QixZQUFZLHdCQUF3QixhQUFhLEtBQUssT0FBTyx3QkFBd0IsOEJBQThCLFVBQVUsV0FBVyx3QkFBd0Isb0JBQW9CLE1BQU0sS0FBSyx3QkFBd0IsOEJBQThCLFlBQVksd0JBQXdCLG1CQUFtQixNQUFNO0FBQUE7QUFBQSxVQUd4ZixXQUFXLFFBQVEsd0JBQXdCLG1DQUFtQyx3QkFBd0Isd0JBQXdCLFVBQVUsV0FBVyx3QkFBd0IsY0FBYyxLQUFLLEtBQUssd0JBQXdCLHdCQUF3QixZQUFZLHdCQUF3QixhQUFhLEtBQUs7QUFBQSxTQUFJO0FBQUEsYUFBTztBQUNsVCxpQkFBTztBQUFBLFFBQ2Y7QUFBQSxNQUVBLFdBQWUsb0JBQW9CLE1BQU0sRUFBRztBQUFBLGVBQVcsV0FBVyxrQkFBa0IsY0FBYyxPQUFPRSxrQkFBaUIsRUFBRSxDQUFDLEVBQUc7QUFBQSxnQkFBWSxXQUFXLFNBQVMsV0FBVyxnQkFBZ0IsV0FBVyxXQUFXLFVBQVUsWUFBWSxjQUFjLE9BQU8sT0FBTyxNQUFNLEtBQUssY0FBYyxLQUFLLEVBQUc7QUFBQSxlQUFXLDJCQUEyQixDQUFDLFdBQVdELG9CQUFtQixjQUFjLE9BQU9DLGtCQUFpQixFQUFFLENBQUMsRUFBRztBQUFBLGVBQVcsT0FBTztBQUNqYSxlQUFPO0FBQUEsTUFDYixNQUFXO0FBQ1AsYUFBTztBQUFBLElBQ1I7QUFTRCxVQUFNLHdCQUF3QixTQUFTYyx1QkFBc0IsU0FBUztBQUNwRSxhQUFPLFlBQVksb0JBQW9CLFlBQVksU0FBU2IsZUFBYztBQUFBLElBQzNFO0FBV0QsVUFBTSxzQkFBc0IsU0FBU2MscUJBQW9CLGFBQWE7QUFFcEUsb0JBQWMsTUFBTSwwQkFBMEIsYUFBYSxJQUFJO0FBQy9ELFlBQU07QUFBQSxRQUNKO0FBQUEsTUFDTixJQUFRO0FBRUosVUFBSSxDQUFDLGNBQWMsYUFBYSxXQUFXLEdBQUc7QUFDNUM7QUFBQSxNQUNOO0FBQ0ksWUFBTSxZQUFZO0FBQUEsUUFDaEIsVUFBVTtBQUFBLFFBQ1YsV0FBVztBQUFBLFFBQ1gsVUFBVTtBQUFBLFFBQ1YsbUJBQW1CO0FBQUEsUUFDbkIsZUFBZTtBQUFBLE1BQ2hCO0FBQ0QsVUFBSSxJQUFJLFdBQVc7QUFFbkIsYUFBTyxLQUFLO0FBQ1YsY0FBTSxPQUFPLFdBQVcsQ0FBQztBQUN6QixjQUFNO0FBQUEsVUFDSjtBQUFBLFVBQ0E7QUFBQSxVQUNBLE9BQU87QUFBQSxRQUNmLElBQVU7QUFDSixjQUFNLFNBQVMsa0JBQWtCLElBQUk7QUFDckMsWUFBSSxRQUFRLFNBQVMsVUFBVSxZQUFZLFdBQVcsU0FBUztBQUUvRCxrQkFBVSxXQUFXO0FBQ3JCLGtCQUFVLFlBQVk7QUFDdEIsa0JBQVUsV0FBVztBQUNyQixrQkFBVSxnQkFBZ0I7QUFDMUIsc0JBQWMsTUFBTSx1QkFBdUIsYUFBYSxTQUFTO0FBQ2pFLGdCQUFRLFVBQVU7QUFJbEIsWUFBSSx5QkFBeUIsV0FBVyxRQUFRLFdBQVcsU0FBUztBQUVsRSwyQkFBaUIsTUFBTSxXQUFXO0FBRWxDLGtCQUFRLDhCQUE4QjtBQUFBLFFBQzlDO0FBRU0sWUFBSSxnQkFBZ0IsV0FBVyxpQ0FBaUMsS0FBSyxHQUFHO0FBQ3RFLDJCQUFpQixNQUFNLFdBQVc7QUFDbEM7QUFBQSxRQUNSO0FBRU0sWUFBSSxVQUFVLGVBQWU7QUFDM0I7QUFBQSxRQUNSO0FBRU0seUJBQWlCLE1BQU0sV0FBVztBQUVsQyxZQUFJLENBQUMsVUFBVSxVQUFVO0FBQ3ZCO0FBQUEsUUFDUjtBQUVNLFlBQUksQ0FBQyw0QkFBNEIsV0FBVyxRQUFRLEtBQUssR0FBRztBQUMxRCwyQkFBaUIsTUFBTSxXQUFXO0FBQ2xDO0FBQUEsUUFDUjtBQUVNLFlBQUksb0JBQW9CO0FBQ3RCLHVCQUFhLENBQUNyQixnQkFBZUMsV0FBVUMsWUFBVyxHQUFHLFVBQVE7QUFDM0Qsb0JBQVEsY0FBYyxPQUFPLE1BQU0sR0FBRztBQUFBLFVBQ2hELENBQVM7QUFBQSxRQUNUO0FBRU0sY0FBTSxRQUFRLGtCQUFrQixZQUFZLFFBQVE7QUFDcEQsWUFBSSxDQUFDLGtCQUFrQixPQUFPLFFBQVEsS0FBSyxHQUFHO0FBQzVDO0FBQUEsUUFDUjtBQUVNLFlBQUksc0JBQXNCLE9BQU8saUJBQWlCLFlBQVksT0FBTyxhQUFhLHFCQUFxQixZQUFZO0FBQ2pILGNBQUksYUFBYztBQUFBLGVBQU87QUFDdkIsb0JBQVEsYUFBYSxpQkFBaUIsT0FBTyxNQUFNLEdBQUM7QUFBQSxjQUNsRCxLQUFLLGVBQ0g7QUFDRSx3QkFBUSxtQkFBbUIsV0FBVyxLQUFLO0FBQzNDO0FBQUEsY0FDaEI7QUFBQSxjQUNZLEtBQUssb0JBQ0g7QUFDRSx3QkFBUSxtQkFBbUIsZ0JBQWdCLEtBQUs7QUFDaEQ7QUFBQSxjQUNoQjtBQUFBLFlBQ0E7QUFBQSxVQUNBO0FBQUEsUUFDQTtBQUVNLFlBQUk7QUFDRixjQUFJLGNBQWM7QUFDaEIsd0JBQVksZUFBZSxjQUFjLE1BQU0sS0FBSztBQUFBLFVBQzlELE9BQWU7QUFFTCx3QkFBWSxhQUFhLE1BQU0sS0FBSztBQUFBLFVBQzlDO0FBQ1EsY0FBSSxhQUFhLFdBQVcsR0FBRztBQUM3Qix5QkFBYSxXQUFXO0FBQUEsVUFDbEMsT0FBZTtBQUNMLHFCQUFTLFVBQVUsT0FBTztBQUFBLFVBQ3BDO0FBQUEsUUFDTyxTQUFRLEdBQUc7QUFBQSxRQUFBO0FBQUEsTUFDbEI7QUFFSSxvQkFBYyxNQUFNLHlCQUF5QixhQUFhLElBQUk7QUFBQSxJQUMvRDtBQU1ELFVBQU0scUJBQXFCLFNBQVNvQixvQkFBbUIsVUFBVTtBQUMvRCxVQUFJLGFBQWE7QUFDakIsWUFBTSxpQkFBaUIsb0JBQW9CLFFBQVE7QUFFbkQsb0JBQWMsTUFBTSx5QkFBeUIsVUFBVSxJQUFJO0FBQzNELGFBQU8sYUFBYSxlQUFlLFlBQVk7QUFFN0Msc0JBQWMsTUFBTSx3QkFBd0IsWUFBWSxJQUFJO0FBRTVELDBCQUFrQixVQUFVO0FBRTVCLDRCQUFvQixVQUFVO0FBRTlCLFlBQUksV0FBVyxtQkFBbUIsa0JBQWtCO0FBQ2xELFVBQUFBLG9CQUFtQixXQUFXLE9BQU87QUFBQSxRQUM3QztBQUFBLE1BQ0E7QUFFSSxvQkFBYyxNQUFNLHdCQUF3QixVQUFVLElBQUk7QUFBQSxJQUMzRDtBQUVELGNBQVUsV0FBVyxTQUFVLE9BQU87QUFDcEMsVUFBSSxNQUFNLFVBQVUsU0FBUyxLQUFLLFVBQVUsQ0FBQyxNQUFNLFNBQVksVUFBVSxDQUFDLElBQUksQ0FBRTtBQUNoRixVQUFJLE9BQU87QUFDWCxVQUFJLGVBQWU7QUFDbkIsVUFBSSxjQUFjO0FBQ2xCLFVBQUksYUFBYTtBQUlqQix1QkFBaUIsQ0FBQztBQUNsQixVQUFJLGdCQUFnQjtBQUNsQixnQkFBUTtBQUFBLE1BQ2Q7QUFFSSxVQUFJLE9BQU8sVUFBVSxZQUFZLENBQUMsUUFBUSxLQUFLLEdBQUc7QUFDaEQsWUFBSSxPQUFPLE1BQU0sYUFBYSxZQUFZO0FBQ3hDLGtCQUFRLE1BQU0sU0FBVTtBQUN4QixjQUFJLE9BQU8sVUFBVSxVQUFVO0FBQzdCLGtCQUFNLGdCQUFnQixpQ0FBaUM7QUFBQSxVQUNqRTtBQUFBLFFBQ0EsT0FBYTtBQUNMLGdCQUFNLGdCQUFnQiw0QkFBNEI7QUFBQSxRQUMxRDtBQUFBLE1BQ0E7QUFFSSxVQUFJLENBQUMsVUFBVSxhQUFhO0FBQzFCLGVBQU87QUFBQSxNQUNiO0FBRUksVUFBSSxDQUFDLFlBQVk7QUFDZixxQkFBYSxHQUFHO0FBQUEsTUFDdEI7QUFFSSxnQkFBVSxVQUFVLENBQUU7QUFFdEIsVUFBSSxPQUFPLFVBQVUsVUFBVTtBQUM3QixtQkFBVztBQUFBLE1BQ2pCO0FBQ0ksVUFBSSxVQUFVO0FBRVosWUFBSSxNQUFNLFVBQVU7QUFDbEIsZ0JBQU0sVUFBVSxrQkFBa0IsTUFBTSxRQUFRO0FBQ2hELGNBQUksQ0FBQyxhQUFhLE9BQU8sS0FBSyxZQUFZLE9BQU8sR0FBRztBQUNsRCxrQkFBTSxnQkFBZ0IseURBQXlEO0FBQUEsVUFDekY7QUFBQSxRQUNBO0FBQUEsTUFDQSxXQUFlLGlCQUFpQixNQUFNO0FBR2hDLGVBQU8sY0FBYyxTQUFTO0FBQzlCLHVCQUFlLEtBQUssY0FBYyxXQUFXLE9BQU8sSUFBSTtBQUN4RCxZQUFJLGFBQWEsYUFBYSxVQUFVLFdBQVcsYUFBYSxhQUFhLFFBQVE7QUFFbkYsaUJBQU87QUFBQSxRQUNmLFdBQWlCLGFBQWEsYUFBYSxRQUFRO0FBQzNDLGlCQUFPO0FBQUEsUUFDZixPQUFhO0FBRUwsZUFBSyxZQUFZLFlBQVk7QUFBQSxRQUNyQztBQUFBLE1BQ0EsT0FBVztBQUVMLFlBQUksQ0FBQyxjQUFjLENBQUMsc0JBQXNCLENBQUM7QUFBQSxRQUUzQyxNQUFNLFFBQVEsR0FBRyxNQUFNLElBQUk7QUFDekIsaUJBQU8sc0JBQXNCLHNCQUFzQixtQkFBbUIsV0FBVyxLQUFLLElBQUk7QUFBQSxRQUNsRztBQUVNLGVBQU8sY0FBYyxLQUFLO0FBRTFCLFlBQUksQ0FBQyxNQUFNO0FBQ1QsaUJBQU8sYUFBYSxPQUFPLHNCQUFzQixZQUFZO0FBQUEsUUFDckU7QUFBQSxNQUNBO0FBRUksVUFBSSxRQUFRLFlBQVk7QUFDdEIscUJBQWEsS0FBSyxVQUFVO0FBQUEsTUFDbEM7QUFFSSxZQUFNLGVBQWUsb0JBQW9CLFdBQVcsUUFBUSxJQUFJO0FBRWhFLGFBQU8sY0FBYyxhQUFhLFlBQVk7QUFFNUMsMEJBQWtCLFdBQVc7QUFFN0IsNEJBQW9CLFdBQVc7QUFFL0IsWUFBSSxZQUFZLG1CQUFtQixrQkFBa0I7QUFDbkQsNkJBQW1CLFlBQVksT0FBTztBQUFBLFFBQzlDO0FBQUEsTUFDQTtBQUVJLFVBQUksVUFBVTtBQUNaLGVBQU87QUFBQSxNQUNiO0FBRUksVUFBSSxZQUFZO0FBQ2QsWUFBSSxxQkFBcUI7QUFDdkIsdUJBQWEsdUJBQXVCLEtBQUssS0FBSyxhQUFhO0FBQzNELGlCQUFPLEtBQUssWUFBWTtBQUV0Qix1QkFBVyxZQUFZLEtBQUssVUFBVTtBQUFBLFVBQ2hEO0FBQUEsUUFDQSxPQUFhO0FBQ0wsdUJBQWE7QUFBQSxRQUNyQjtBQUNNLFlBQUksYUFBYSxjQUFjLGFBQWEsZ0JBQWdCO0FBUTFELHVCQUFhLFdBQVcsS0FBSyxrQkFBa0IsWUFBWSxJQUFJO0FBQUEsUUFDdkU7QUFDTSxlQUFPO0FBQUEsTUFDYjtBQUNJLFVBQUksaUJBQWlCLGlCQUFpQixLQUFLLFlBQVksS0FBSztBQUU1RCxVQUFJLGtCQUFrQixhQUFhLFVBQVUsS0FBSyxLQUFLLGlCQUFpQixLQUFLLGNBQWMsV0FBVyxLQUFLLGNBQWMsUUFBUSxRQUFRLFdBQVcsY0FBYyxLQUFLLGNBQWMsUUFBUSxJQUFJLEdBQUc7QUFDbE0seUJBQWlCLGVBQWUsS0FBSyxjQUFjLFFBQVEsT0FBTyxRQUFRO0FBQUEsTUFDaEY7QUFFSSxVQUFJLG9CQUFvQjtBQUN0QixxQkFBYSxDQUFDdEIsZ0JBQWVDLFdBQVVDLFlBQVcsR0FBRyxVQUFRO0FBQzNELDJCQUFpQixjQUFjLGdCQUFnQixNQUFNLEdBQUc7QUFBQSxRQUNoRSxDQUFPO0FBQUEsTUFDUDtBQUNJLGFBQU8sc0JBQXNCLHNCQUFzQixtQkFBbUIsV0FBVyxjQUFjLElBQUk7QUFBQSxJQUNwRztBQUNELGNBQVUsWUFBWSxXQUFZO0FBQ2hDLFVBQUksTUFBTSxVQUFVLFNBQVMsS0FBSyxVQUFVLENBQUMsTUFBTSxTQUFZLFVBQVUsQ0FBQyxJQUFJLENBQUU7QUFDaEYsbUJBQWEsR0FBRztBQUNoQixtQkFBYTtBQUFBLElBQ2Q7QUFDRCxjQUFVLGNBQWMsV0FBWTtBQUNsQyxlQUFTO0FBQ1QsbUJBQWE7QUFBQSxJQUNkO0FBQ0QsY0FBVSxtQkFBbUIsU0FBVSxLQUFLLE1BQU0sT0FBTztBQUV2RCxVQUFJLENBQUMsUUFBUTtBQUNYLHFCQUFhLENBQUEsQ0FBRTtBQUFBLE1BQ3JCO0FBQ0ksWUFBTSxRQUFRLGtCQUFrQixHQUFHO0FBQ25DLFlBQU0sU0FBUyxrQkFBa0IsSUFBSTtBQUNyQyxhQUFPLGtCQUFrQixPQUFPLFFBQVEsS0FBSztBQUFBLElBQzlDO0FBQ0QsY0FBVSxVQUFVLFNBQVUsWUFBWSxjQUFjO0FBQ3RELFVBQUksT0FBTyxpQkFBaUIsWUFBWTtBQUN0QztBQUFBLE1BQ047QUFDSSxnQkFBVSxNQUFNLFVBQVUsR0FBRyxZQUFZO0FBQUEsSUFDMUM7QUFDRCxjQUFVLGFBQWEsU0FBVSxZQUFZLGNBQWM7QUFDekQsVUFBSSxpQkFBaUIsUUFBVztBQUM5QixjQUFNLFFBQVEsaUJBQWlCLE1BQU0sVUFBVSxHQUFHLFlBQVk7QUFDOUQsZUFBTyxVQUFVLEtBQUssU0FBWSxZQUFZLE1BQU0sVUFBVSxHQUFHLE9BQU8sQ0FBQyxFQUFFLENBQUM7QUFBQSxNQUNsRjtBQUNJLGFBQU8sU0FBUyxNQUFNLFVBQVUsQ0FBQztBQUFBLElBQ2xDO0FBQ0QsY0FBVSxjQUFjLFNBQVUsWUFBWTtBQUM1QyxZQUFNLFVBQVUsSUFBSSxDQUFFO0FBQUEsSUFDdkI7QUFDRCxjQUFVLGlCQUFpQixXQUFZO0FBQ3JDLGNBQVEsZ0JBQWlCO0FBQUEsSUFDMUI7QUFDRCxXQUFPO0FBQUEsRUFDVDtBQUNBLE1BQUksU0FBUyxnQkFBaUI7QUMxeUM5QixRQUFNLDJCQUEyQixDQUFDLFlBQTBCO0FBRTFELFVBQU0sUUFBUSxRQUFRLFNBQVMsUUFBUSxXQUFXO0FBRTNDLFdBQUE7QUFBQSxNQUNMLElBQUksUUFBUTtBQUFBLE1BQ1osU0FBUyxRQUFRO0FBQUEsTUFDakI7QUFBQTtBQUFBLE1BQ0EsU0FBUyxRQUFRO0FBQUEsTUFDakIsVUFBVSxRQUFRO0FBQUEsTUFDbEIsTUFBTSxRQUFRLFFBQVE7QUFBQSxNQUN0QixZQUFZLFFBQVEsY0FBYztBQUFBLElBQ3BDO0FBQUEsRUFDRjtBQWtCTyxRQUFNLGlCQUFpQjtBQUFBO0FBQUEsSUFFNUIsTUFBTSxnQkFBb0M7QUFDeEMsWUFBTSxjQUFjO0FBQ3BCLFlBQU0sY0FBYztBQUNwQixVQUFJLFVBQVU7QUFFZCxhQUFPLFVBQVUsYUFBYTtBQUN4QixZQUFBO0FBQ0ksZ0JBQUEsWUFBWSxNQUFNLGFBQWE7QUFDakMsY0FBQSxDQUFDLFVBQVUsT0FBTztBQUNkLGtCQUFBLElBQUksTUFBTSx5QkFBeUI7QUFBQSxVQUFBO0FBR25DLGtCQUFBO0FBQUEsWUFDTixxREFDRSxVQUFVLENBQ1osSUFBSSxXQUFXO0FBQUEsVUFDakI7QUFDQSxnQkFBTSxXQUFXLE1BQU0sTUFBTSxHQUFHLE9BQU8sT0FBTyxpQkFBaUI7QUFBQSxZQUM3RCxTQUFTO0FBQUEsY0FDUCxlQUFlLFVBQVUsVUFBVSxLQUFLO0FBQUEsY0FDeEMsaUJBQWlCO0FBQUEsY0FDakIsZ0JBQWdCO0FBQUEsY0FDaEIsUUFBUTtBQUFBLFlBQ1Y7QUFBQSxZQUNBLGFBQWE7QUFBQSxZQUNiLE9BQU87QUFBQSxZQUNQLE1BQU07QUFBQSxVQUFBLENBQ1A7QUFFRyxjQUFBLENBQUMsU0FBUyxJQUFJO0FBQ2hCLGtCQUFNLElBQUksTUFBTSw2QkFBNkIsU0FBUyxVQUFVLEVBQUU7QUFBQSxVQUFBO0FBRzlELGdCQUFBLFdBQVcsTUFBTSxTQUFTLEtBQUs7QUFDL0IsZ0JBQUEsb0JBQW9CLFNBQVMsSUFBSSx3QkFBd0I7QUFHL0QsZ0JBQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxFQUFFLFVBQVUsbUJBQW1CO0FBQ3RELGtCQUFBO0FBQUEsWUFDTjtBQUFBLFlBQ0Esa0JBQWtCO0FBQUEsVUFDcEI7QUFFTyxpQkFBQTtBQUFBLGlCQUNBLE9BQU87QUFDZDtBQUNRLGtCQUFBO0FBQUEsWUFDTiwrQ0FBK0MsT0FBTyxJQUFJLFdBQVc7QUFBQSxZQUNyRTtBQUFBLFVBQ0Y7QUFHQSxjQUFJLGlCQUFpQixhQUFhLE1BQU0sWUFBWSxtQkFBbUI7QUFDN0Qsb0JBQUE7QUFBQSxjQUNOO0FBQUEsWUFDRjtBQUNRLG9CQUFBO0FBQUEsY0FDTjtBQUFBLFlBQ0Y7QUFDUSxvQkFBQTtBQUFBLGNBQ047QUFBQSxZQUNGO0FBQ1Esb0JBQUE7QUFBQSxjQUNOO0FBQUEsWUFDRjtBQUFBLFVBQUE7QUFJRixjQUFJLFdBQVcsYUFBYTtBQUNsQixvQkFBQTtBQUFBLGNBQ047QUFBQSxZQUNGO0FBR0ksZ0JBQUE7QUFDSSxvQkFBQSxFQUFFLFdBQVcsT0FBTyxNQUFNLE9BQU8sUUFBUSxNQUFNO0FBQUEsZ0JBQ25EO0FBQUEsY0FDRjtBQUNRLHNCQUFBO0FBQUEsZ0JBQ047QUFBQSxnQkFDQSxTQUFTO0FBQUEsY0FDWDtBQUNPLHFCQUFBO0FBQUEscUJBQ0EsY0FBYztBQUNiLHNCQUFBO0FBQUEsZ0JBQ047QUFBQSxnQkFDQTtBQUFBLGNBQ0Y7QUFDQSxxQkFBTyxDQUFDO0FBQUEsWUFBQTtBQUFBLFVBQ1Y7QUFJRixnQkFBTSxJQUFJO0FBQUEsWUFBUSxDQUFDLFlBQ2pCLFdBQVcsU0FBUyxjQUFjLEtBQUssSUFBSSxHQUFHLFVBQVUsQ0FBQyxDQUFDO0FBQUEsVUFDNUQ7QUFBQSxRQUFBO0FBQUEsTUFDRjtBQUlGLGFBQU8sQ0FBQztBQUFBLElBQ1Y7QUFBQTtBQUFBLElBR0EsTUFBTSxjQUFjLGFBQW9EO0FBQ3RFLFlBQU0sY0FBYztBQUNwQixZQUFNLGNBQWM7QUFDcEIsVUFBSSxVQUFVO0FBRWQsYUFBTyxVQUFVLGFBQWE7QUFDeEIsWUFBQTtBQUNJLGdCQUFBLFlBQVksTUFBTSxhQUFhO0FBQ2pDLGNBQUEsQ0FBQyxVQUFVLE9BQU87QUFDZCxrQkFBQSxJQUFJLE1BQU0seUJBQXlCO0FBQUEsVUFBQTtBQUduQyxrQkFBQTtBQUFBLFlBQ04sd0NBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFVBQ2pCO0FBR0EsZ0JBQU0sV0FBVyxNQUFNLE1BQU0sR0FBRyxPQUFPLE9BQU8saUJBQWlCO0FBQUEsWUFDN0QsUUFBUTtBQUFBLFlBQ1IsU0FBUztBQUFBLGNBQ1AsZ0JBQWdCO0FBQUEsY0FDaEIsZUFBZSxVQUFVLFVBQVUsS0FBSztBQUFBLGNBQ3hDLGlCQUFpQjtBQUFBLFlBQ25CO0FBQUEsWUFDQSxhQUFhO0FBQUEsWUFDYixPQUFPO0FBQUEsWUFDUCxNQUFNO0FBQUEsWUFDTixNQUFNLEtBQUssVUFBVTtBQUFBLGNBQ25CLEdBQUc7QUFBQSxjQUNILFNBQVNxQixPQUFVLFNBQVMsWUFBWSxPQUFPO0FBQUEsWUFDaEQsQ0FBQTtBQUFBLFVBQUEsQ0FDRjtBQUVHLGNBQUEsQ0FBQyxTQUFTLElBQUk7QUFDaEIsa0JBQU0sSUFBSSxNQUFNLDZCQUE2QixTQUFTLFVBQVUsRUFBRTtBQUFBLFVBQUE7QUFHOUQsZ0JBQUEsaUJBQWlCLE1BQU0sU0FBUyxLQUFLO0FBQ3JDLGdCQUFBLG1CQUFtQix5QkFBeUIsY0FBYztBQUcxRCxnQkFBQSxFQUFFLFdBQVcsQ0FBQSxNQUFPLE1BQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxVQUFVO0FBQzdELGdCQUFBLE9BQU8sUUFBUSxNQUFNLElBQUk7QUFBQSxZQUM3QixVQUFVLENBQUMsR0FBRyxVQUFVLGdCQUFnQjtBQUFBLFVBQUEsQ0FDekM7QUFFTSxpQkFBQTtBQUFBLGlCQUNBLE9BQU87QUFDTixrQkFBQTtBQUFBLFlBQ04sOENBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFlBQ2Y7QUFBQSxVQUNGO0FBRUksY0FBQSxVQUFVLGNBQWMsR0FBRztBQUM3QixrQkFBTSxJQUFJLFFBQVEsQ0FBQyxZQUFZLFdBQVcsU0FBUyxXQUFXLENBQUM7QUFDL0Q7QUFBQSxVQUFBLE9BQ0s7QUFDQyxrQkFBQTtBQUFBLFVBQUE7QUFBQSxRQUNSO0FBQUEsTUFDRjtBQUlJLFlBQUEsSUFBSSxNQUFNLGdEQUFnRDtBQUFBLElBQ2xFO0FBQUE7QUFBQSxJQUdBLE1BQU0sY0FBYyxTQUFvQztBQUN0RCxZQUFNLGNBQWM7QUFDcEIsWUFBTSxjQUFjO0FBQ3BCLFVBQUksVUFBVTtBQUVkLGFBQU8sVUFBVSxhQUFhO0FBQ3hCLFlBQUE7QUFDSSxnQkFBQSxZQUFZLE1BQU0sYUFBYTtBQUNqQyxjQUFBLENBQUMsVUFBVSxPQUFPO0FBQ2Qsa0JBQUEsSUFBSSxNQUFNLHlCQUF5QjtBQUFBLFVBQUE7QUFHbkMsa0JBQUE7QUFBQSxZQUNOLHdDQUNFLFVBQVUsQ0FDWixJQUFJLFdBQVc7QUFBQSxVQUNqQjtBQUdBLGdCQUFNLGVBQWU7QUFBQSxZQUNuQixLQUFLLFFBQVE7QUFBQSxZQUNiLFNBQVMsUUFBUTtBQUFBLFlBQ2pCLE9BQU8sUUFBUTtBQUFBO0FBQUEsWUFDZixTQUFTQSxPQUFVLFNBQVMsUUFBUSxPQUFPO0FBQUEsWUFDM0MsVUFBVSxRQUFRO0FBQUEsWUFDbEIsTUFBTSxRQUFRO0FBQUEsWUFDZCxZQUFZLFFBQVE7QUFBQSxVQUN0QjtBQUdBLGdCQUFNLFdBQVcsTUFBTSxNQUFNLEdBQUcsT0FBTyxPQUFPLGlCQUFpQjtBQUFBLFlBQzdELFFBQVE7QUFBQSxZQUNSLFNBQVM7QUFBQSxjQUNQLGdCQUFnQjtBQUFBLGNBQ2hCLFFBQVE7QUFBQSxjQUNSLGVBQWUsVUFBVSxVQUFVLEtBQUs7QUFBQSxjQUN4QyxpQkFBaUI7QUFBQSxZQUNuQjtBQUFBLFlBQ0EsYUFBYTtBQUFBLFlBQ2IsT0FBTztBQUFBLFlBQ1AsTUFBTTtBQUFBLFlBQ04sTUFBTSxLQUFLLFVBQVUsWUFBWTtBQUFBLFVBQUEsQ0FDbEM7QUFFRyxjQUFBLENBQUMsU0FBUyxJQUFJO0FBQ2hCLGtCQUFNLElBQUksTUFBTSw2QkFBNkIsU0FBUyxVQUFVLEVBQUU7QUFBQSxVQUFBO0FBRzlELGdCQUFBLGlCQUFpQixNQUFNLFNBQVMsS0FBSztBQUczQyxnQkFBTSxtQkFBbUI7QUFBQSxZQUN2QixHQUFHLHlCQUF5QixjQUFjO0FBQUEsWUFDMUMsT0FBTyxlQUFlLFNBQVMsZUFBZTtBQUFBO0FBQUEsVUFDaEQ7QUFHTSxnQkFBQSxFQUFFLFdBQVcsQ0FBQSxNQUFPLE1BQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxVQUFVO0FBR25FLGdCQUFNLGtCQUFrQixTQUFTLElBQUksQ0FBQyxNQUFlO0FBQy9DLGdCQUFBLEVBQUUsT0FBTyxpQkFBaUIsSUFBSTtBQUN6QixxQkFBQSxFQUFFLEdBQUcsaUJBQWlCO0FBQUEsWUFBQTtBQUV4QixtQkFBQSxFQUFFLEdBQUcsRUFBRTtBQUFBLFVBQUEsQ0FDZjtBQUVELGdCQUFNLE9BQU8sUUFBUSxNQUFNLElBQUksRUFBRSxVQUFVLGlCQUFpQjtBQUVyRCxpQkFBQTtBQUFBLGlCQUNBLE9BQU87QUFDTixrQkFBQTtBQUFBLFlBQ04sOENBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFlBQ2Y7QUFBQSxVQUNGO0FBRUksY0FBQSxVQUFVLGNBQWMsR0FBRztBQUM3QixrQkFBTSxJQUFJLFFBQVEsQ0FBQyxZQUFZLFdBQVcsU0FBUyxXQUFXLENBQUM7QUFDL0Q7QUFBQSxVQUFBLE9BQ0s7QUFDQyxrQkFBQTtBQUFBLFVBQUE7QUFBQSxRQUNSO0FBQUEsTUFDRjtBQUlJLFlBQUEsSUFBSSxNQUFNLGdEQUFnRDtBQUFBLElBQ2xFO0FBQUE7QUFBQSxJQUdBLE1BQU0sY0FBYyxJQUEyQjtBQUM3QyxZQUFNLGNBQWM7QUFDcEIsWUFBTSxjQUFjO0FBQ3BCLFVBQUksVUFBVTtBQUVkLGFBQU8sVUFBVSxhQUFhO0FBQ3hCLFlBQUE7QUFDSSxnQkFBQSxZQUFZLE1BQU0sYUFBYTtBQUNqQyxjQUFBLENBQUMsVUFBVSxPQUFPO0FBQ2Qsa0JBQUEsSUFBSSxNQUFNLHlCQUF5QjtBQUFBLFVBQUE7QUFHbkMsa0JBQUE7QUFBQSxZQUNOLHdDQUNFLFVBQVUsQ0FDWixJQUFJLFdBQVc7QUFBQSxVQUNqQjtBQUNNLGdCQUFBLFdBQVcsTUFBTSxNQUFNLEdBQUcsT0FBTyxPQUFPLGlCQUFpQixFQUFFLElBQUk7QUFBQSxZQUNuRSxRQUFRO0FBQUEsWUFDUixTQUFTO0FBQUEsY0FDUCxlQUFlLFVBQVUsVUFBVSxLQUFLO0FBQUEsY0FDeEMsaUJBQWlCO0FBQUEsWUFDbkI7QUFBQSxZQUNBLGFBQWE7QUFBQSxZQUNiLE9BQU87QUFBQSxZQUNQLE1BQU07QUFBQSxVQUFBLENBQ1A7QUFFRyxjQUFBLENBQUMsU0FBUyxJQUFJO0FBQ2hCLGtCQUFNLElBQUksTUFBTSw2QkFBNkIsU0FBUyxVQUFVLEVBQUU7QUFBQSxVQUFBO0FBSTlELGdCQUFBLEVBQUUsV0FBVyxDQUFBLE1BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFDbkUsZ0JBQU0sa0JBQWtCLFNBQVM7QUFBQSxZQUMvQixDQUFDLFlBQXFCLFFBQVEsT0FBTztBQUFBLFVBQ3ZDO0FBQ0EsZ0JBQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxFQUFFLFVBQVUsaUJBQWlCO0FBRTVEO0FBQUEsaUJBQ08sT0FBTztBQUNOLGtCQUFBO0FBQUEsWUFDTiw4Q0FDRSxVQUFVLENBQ1osSUFBSSxXQUFXO0FBQUEsWUFDZjtBQUFBLFVBQ0Y7QUFFSSxjQUFBLFVBQVUsY0FBYyxHQUFHO0FBQzdCLGtCQUFNLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLFdBQVcsQ0FBQztBQUMvRDtBQUFBLFVBQUEsT0FDSztBQUNDLGtCQUFBO0FBQUEsVUFBQTtBQUFBLFFBQ1I7QUFBQSxNQUNGO0FBSUksWUFBQSxJQUFJLE1BQU0sZ0RBQWdEO0FBQUEsSUFDbEU7QUFBQTtBQUFBLElBR0EsTUFBTSxlQUFtQztBQUNuQyxVQUFBO0FBRUksY0FBQSxrQkFBa0IsTUFBTSxLQUFLLGNBQWM7QUFHM0MsY0FBQSxFQUFFLFVBQVUsZ0JBQWdCLE9BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTTtBQUFBLFVBQ2xFO0FBQUEsUUFDRjtBQUdBLGNBQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxFQUFFLFVBQVUsaUJBQWlCO0FBRXJELGVBQUE7QUFBQSxlQUNBLE9BQU87QUFDTixnQkFBQSxNQUFNLHNDQUFzQyxLQUFLO0FBQ3pELGVBQU8sQ0FBQztBQUFBLE1BQUE7QUFBQSxJQUVaO0FBQUE7QUFBQSxJQUdBLE1BQU0sY0FBa0M7QUFDbEMsVUFBQTtBQUNJLGNBQUEsRUFBRSxXQUFXLENBQUEsTUFBTyxNQUFNLE9BQU8sUUFBUSxNQUFNLElBQUksVUFBVTtBQUM1RCxlQUFBO0FBQUEsZUFDQSxPQUFPO0FBQ04sZ0JBQUEsTUFBTSxzQ0FBc0MsS0FBSztBQUN6RCxlQUFPLENBQUM7QUFBQSxNQUFBO0FBQUEsSUFFWjtBQUFBO0FBQUEsSUFHQSxNQUFNLGdCQUErQjtBQUMvQixVQUFBO0FBRUksY0FBQSxrQkFBa0IsTUFBTSxLQUFLLGNBQWM7QUFHM0MsY0FBQSxFQUFFLFVBQVUsb0JBQW9CLEdBQ3BDLElBQUEsTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFHM0MsY0FBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLEVBQUUsVUFBVSxpQkFBaUI7QUFBQSxlQUNyRCxPQUFPO0FBQ04sZ0JBQUEsTUFBTSxzQ0FBc0MsS0FBSztBQUFBLE1BQUE7QUFBQSxJQUMzRDtBQUFBLEVBRUo7Ozs7QUM3WkEsUUFBQSxhQUFBLGlCQUFBLE1BQUE7QUFJRSxZQUFBLElBQUEsMENBQUE7QUFDQSxZQUFBLElBQUEsMEJBQUEsT0FBQSxLQUFBO0FBR0EsVUFBQSx3QkFBQSxPQUFBLHFCQUFBLFVBQUE7QUFHRSxZQUFBLGNBQUE7QUFDQSxZQUFBLGFBQUE7QUFDQSxVQUFBLFVBQUE7QUFFQSxhQUFBLFVBQUEsYUFBQTtBQUNFLFlBQUE7QUFDRSxrQkFBQTtBQUFBLFlBQVEsc0NBQUEsVUFBQSxDQUFBLElBQUEsV0FBQTtBQUFBLFVBQzBEO0FBRWxFLGdCQUFBLGtCQUFBLE1BQUEsc0JBQUEsa0JBQUE7QUFDQSxpQkFBQTtBQUFBLFFBQU8sU0FBQSxPQUFBO0FBRVA7QUFDQSxnQkFBQSxRQUFBLGFBQUEsS0FBQSxJQUFBLEdBQUEsVUFBQSxDQUFBO0FBQ0Esa0JBQUE7QUFBQSxZQUFRLHFDQUFBLE9BQUE7QUFBQSxZQUNzQztBQUFBLFVBQzVDO0FBR0YsY0FBQSxXQUFBLGFBQUE7QUFDRSxvQkFBQSxNQUFBLCtDQUFBO0FBQ0EsbUJBQUE7QUFBQSxVQUFPO0FBR1Qsa0JBQUEsSUFBQSwwQkFBQSxLQUFBLE9BQUE7QUFDQSxnQkFBQSxJQUFBLFFBQUEsQ0FBQSxZQUFBLFdBQUEsU0FBQSxLQUFBLENBQUE7QUFBQSxRQUF5RDtBQUFBLE1BQzNEO0FBR0YsYUFBQTtBQUFBLElBQU87QUFJVCwwQkFBQSxLQUFBLEVBQUEsS0FBQSxPQUFBLG9CQUFBO0FBRUksVUFBQSxpQkFBQTtBQUVFLFlBQUE7QUFDRSxnQkFBQSxlQUFBLGFBQUE7QUFBQSxRQUFrQyxTQUFBLE9BQUE7QUFFbEMsa0JBQUEsTUFBQSxtQ0FBQSxLQUFBO0FBQUEsUUFBc0Q7QUFBQSxNQUN4RCxPQUFBO0FBR0EsZ0JBQUE7QUFBQSxVQUFRO0FBQUEsUUFDTjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLENBQUEsRUFBQSxNQUFBLENBQUEsVUFBQTtBQUdBLGNBQUEsTUFBQSxxREFBQSxLQUFBO0FBQUEsSUFBd0UsQ0FBQTtBQUk1RSxnQkFBQSxZQUFBO0FBQ0UsWUFBQSxZQUFBLE1BQUEsYUFBQTtBQUNBLFVBQUEsVUFBQSxpQkFBQTtBQUNFLFlBQUE7QUFDRSxnQkFBQSxlQUFBLGFBQUE7QUFBQSxRQUFrQyxTQUFBLE9BQUE7QUFFbEMsa0JBQUEsTUFBQSxvQ0FBQSxLQUFBO0FBQUEsUUFBdUQ7QUFBQSxNQUN6RDtBQUFBLElBQ0YsR0FBQSxJQUFBLEtBQUEsR0FBQTtBQUlGLFlBQUEsUUFBQSxVQUFBLFlBQUEsQ0FBQSxTQUFBLGNBQUE7QUFDRSxVQUFBLGNBQUEsV0FBQSxRQUFBLE9BQUE7QUFDRSxnQkFBQSxJQUFBLG9EQUFBO0FBQ0EscUJBQUEsRUFBQSxLQUFBLE9BQUEsY0FBQTtBQUNFLGNBQUEsVUFBQSxpQkFBQTtBQUNFLGdCQUFBO0FBQ0Usb0JBQUEsZUFBQSxhQUFBO0FBQUEsWUFBa0MsU0FBQSxPQUFBO0FBRWxDLHNCQUFBLE1BQUEsOENBQUEsS0FBQTtBQUFBLFlBQWlFO0FBQUEsVUFDbkU7QUFBQSxRQUNGLENBQUE7QUFBQSxNQUNEO0FBQUEsSUFDSCxDQUFBO0FBSUYsVUFBQSxtQkFBQTtBQUFBLE1BQXlCO0FBQUEsUUFDdkIsSUFBQSxPQUFBLFdBQUE7QUFBQSxRQUN3QixTQUFBO0FBQUEsUUFDYixPQUFBO0FBQUEsUUFDRixTQUFBO0FBQUEsUUFDRSxVQUFBO0FBQUEsUUFDQyxNQUFBO0FBQUEsUUFDSixZQUFBO0FBQUEsTUFDTTtBQUFBLElBQ2Q7QUFJRixZQUFBLFFBQUEsWUFBQSxZQUFBLE9BQUEsWUFBQTtBQUNFLGNBQUEsSUFBQSwyQ0FBQSxRQUFBLE1BQUE7QUFFQSxVQUFBO0FBQ0UsWUFBQSxRQUFBLFdBQUEsV0FBQTtBQUNFLGtCQUFBLElBQUEsOENBQUE7QUFDQSxnQkFBQSxRQUFBLFFBQUEsTUFBQSxJQUFBLEVBQUEsVUFBQSxrQkFBQTtBQUNBLGtCQUFBLElBQUEsNkNBQUE7QUFHQSxnQkFBQSxrQkFBQSxNQUFBLHNCQUFBLElBQUE7QUFHQSxjQUFBLGlCQUFBO0FBQ0UsZ0JBQUE7QUFDRSx5QkFBQSxXQUFBLGtCQUFBO0FBQ0Usc0JBQUEsZUFBQSxjQUFBLE9BQUE7QUFBQSxjQUEwQztBQUU1QyxzQkFBQSxJQUFBLCtDQUFBO0FBQUEsWUFBMkQsU0FBQSxPQUFBO0FBRTNELHNCQUFBLE1BQUEsOENBQUEsS0FBQTtBQUFBLFlBQWlFO0FBQUEsVUFDbkU7QUFBQSxRQUNGLE9BQUE7QUFHQSxnQkFBQSxzQkFBQSxLQUFBO0FBQUEsUUFBaUM7QUFBQSxNQUNuQyxTQUFBLE9BQUE7QUFFQSxnQkFBQSxNQUFBLHNDQUFBLEtBQUE7QUFBQSxNQUF5RDtBQUczRCxVQUFBO0FBRUUsZ0JBQUEsUUFBQSxNQUFBLElBQUEsQ0FBQSxVQUFBLEdBQUEsQ0FBQUMsWUFBQTtBQUNFLGNBQUEsQ0FBQUEsUUFBQSxZQUFBQSxRQUFBLFNBQUEsV0FBQSxHQUFBO0FBQ0Usb0JBQUEsSUFBQSw2Q0FBQTtBQUNBLG9CQUFBLFFBQUEsTUFBQSxJQUFBLEVBQUEsVUFBQSxrQkFBQTtBQUFBLFVBQXdEO0FBQUEsUUFDMUQsQ0FBQTtBQUFBLE1BQ0QsU0FBQSxPQUFBO0FBRUQsZ0JBQUEsTUFBQSxtREFBQSxLQUFBO0FBQUEsTUFBc0U7QUFBQSxJQUN4RSxDQUFBO0FBSUYsVUFBQSxrQkFBQSxvQkFBQSxJQUFBO0FBR0EsWUFBQSxRQUFBLFVBQUEsWUFBQSxDQUFBLFNBQUEsUUFBQSxpQkFBQTs7QUFDRTtBQUNFLGdCQUFBLElBQUEsc0NBQUE7QUFBQSxVQUFrRDtBQUFBLFVBQ2hEO0FBQUEsVUFDQSxNQUFBQyxNQUFBLE9BQUEsUUFBQSxnQkFBQUEsSUFBQTtBQUFBLFVBQ2lCLE1BQUFDLE1BQUEsT0FBQSxRQUFBLGdCQUFBQSxJQUFBO0FBQUEsUUFDQSxDQUFBO0FBQUEsTUFDbEI7QUFHSCxVQUFBLFFBQUEsU0FBQSxxQkFBQTtBQUNFLHdCQUFBLEVBQUEsS0FBQSxDQUFBLG9CQUFBO0FBQ0UsdUJBQUEsRUFBQSxpQkFBQTtBQUFBLFFBQWdDLENBQUE7QUFFbEMsZUFBQTtBQUFBLE1BQU87QUFHVCxVQUFBLFFBQUEsU0FBQSxnQkFBQTtBQUNFLGdCQUFBLElBQUEsMENBQUE7QUFDQSxnQkFBQSxRQUFBLE1BQUEsSUFBQSxDQUFBLFVBQUEsR0FBQSxDQUFBRixZQUFBO0FBQ0UsY0FBQSxRQUFBLFFBQUEsV0FBQTtBQUNFLG9CQUFBO0FBQUEsY0FBUTtBQUFBLGNBQ04sUUFBQSxRQUFBO0FBQUEsWUFDZ0I7QUFFbEIseUJBQUEsRUFBQSxPQUFBLFFBQUEsUUFBQSxVQUFBLENBQUE7QUFDQTtBQUFBLFVBQUE7QUFJRixjQUFBLFdBQUEsTUFBQSxRQUFBQSxRQUFBLFFBQUEsSUFBQUEsUUFBQSxXQUFBLENBQUE7QUFHQSxrQkFBQSxJQUFBLHlDQUFBQSxRQUFBLFFBQUE7QUFDQSxrQkFBQSxJQUFBLHdDQUFBLFFBQUE7QUFHQSxjQUFBLFNBQUEsV0FBQSxHQUFBO0FBQ0UsdUJBQUE7QUFFQSxvQkFBQSxRQUFBLE1BQUEsSUFBQSxFQUFBLFVBQUEsa0JBQUE7QUFDQSxvQkFBQTtBQUFBLGNBQVE7QUFBQSxjQUNOO0FBQUEsWUFDQTtBQUFBLFVBQ0Y7QUFHRixrQkFBQSxJQUFBLGtEQUFBLFFBQUE7QUFDQSx1QkFBQSxFQUFBLFVBQUE7QUFBQSxRQUFtQyxDQUFBO0FBRXJDLGVBQUE7QUFBQSxNQUFPO0FBR1QsVUFBQSxRQUFBLFNBQUEsb0JBQUE7QUFDRSxTQUFBLFlBQUE7O0FBQ0Usa0JBQUEsSUFBQSw0Q0FBQTtBQUNBLGNBQUEsR0FBQUMsTUFBQSxRQUFBLFVBQUEsZ0JBQUFBLElBQUEsU0FBQTtBQUNFLG9CQUFBLE1BQUEsOEJBQUE7QUFDQSx5QkFBQSxFQUFBLFNBQUEsT0FBQSxPQUFBLG9CQUFBLENBQUE7QUFDQTtBQUFBLFVBQUE7QUFHRixjQUFBO0FBQ0Usa0JBQUEsVUFBQSxNQUFBLFlBQUEsUUFBQSxLQUFBO0FBQ0EsZ0JBQUEsU0FBQTtBQUNFLHNCQUFBLElBQUEsd0NBQUE7QUFFQSxrQkFBQTtBQUNFLHNCQUFBLGVBQUEsYUFBQTtBQUNBLDZCQUFBLEVBQUEsU0FBQSxNQUFBO0FBQUEsY0FBOEIsU0FBQSxPQUFBO0FBRTlCLHdCQUFBO0FBQUEsa0JBQVE7QUFBQSxrQkFDTjtBQUFBLGdCQUNBO0FBRUYsNkJBQUEsRUFBQSxTQUFBLE1BQUE7QUFBQSxjQUE4QjtBQUFBLFlBQ2hDLE9BQUE7QUFFQSxzQkFBQSxNQUFBLHNDQUFBO0FBQ0Esb0JBQUEsUUFBQSxRQUFBLE1BQUEsT0FBQTtBQUFBLGdCQUFtQztBQUFBLGdCQUNqQztBQUFBLGdCQUNBO0FBQUEsZ0JBQ0E7QUFBQSxnQkFDQTtBQUFBLGNBQ0EsQ0FBQTtBQUVGLDJCQUFBLEVBQUEsU0FBQSxPQUFBLE9BQUEsZ0JBQUEsQ0FBQTtBQUFBLFlBQXVEO0FBQUEsVUFDekQsU0FBQSxPQUFBO0FBRUEsb0JBQUEsTUFBQSx3Q0FBQSxLQUFBO0FBQ0EseUJBQUEsRUFBQSxTQUFBLE9BQUEsT0FBQSwyQkFBQSxDQUFBO0FBQUEsVUFBa0U7QUFBQSxRQUNwRSxHQUFBO0FBRUYsZUFBQTtBQUFBLE1BQU87QUFHVCxVQUFBLFFBQUEsU0FBQSxlQUFBO0FBQ0Usd0JBQUEsRUFBQSxLQUFBLENBQUEsb0JBQUE7QUFFSSx1QkFBQSxFQUFBLGlCQUFBO0FBQUEsUUFBZ0MsQ0FBQSxFQUFBLE1BQUEsQ0FBQSxVQUFBO0FBR2hDLGtCQUFBLE1BQUEsb0NBQUEsS0FBQTtBQUNBLHVCQUFBLEVBQUEsaUJBQUEsT0FBQTtBQUFBLFFBQXVDLENBQUE7QUFFM0MsZUFBQTtBQUFBLE1BQU87QUFHVCxVQUFBLFFBQUEsU0FBQSx1QkFBQTtBQUNFLGNBQUEsU0FBQSxZQUFBLFFBQUEsbUJBQUE7QUFDQSxZQUFBLFNBQUEsQ0FBQSxnQkFBQSxJQUFBLEtBQUEsR0FBQTtBQUNFLDBCQUFBLElBQUEsS0FBQTtBQUNBLGtCQUFBLElBQUEsa0JBQUEsS0FBQSxpQ0FBQTtBQUNBLHVCQUFBLEVBQUEsU0FBQSxNQUFBO0FBQUEsUUFBOEIsV0FBQSxPQUFBO0FBRTlCLGtCQUFBLElBQUEsa0JBQUEsS0FBQSxzQkFBQTtBQUNBLHVCQUFBLEVBQUEsU0FBQSxNQUFBLG9CQUFBLEtBQUEsQ0FBQTtBQUFBLFFBQXdEO0FBRTFELGVBQUE7QUFBQSxNQUFPO0FBR1QsVUFBQSxRQUFBLFNBQUEsZ0JBQUE7QUFFRSxnQkFBQSxRQUFBLFlBQUEsRUFBQSxNQUFBLG9CQUFBLENBQUE7QUFDQSxlQUFBO0FBQUEsTUFBTztBQUFBLElBQ1QsQ0FBQTtBQUlGLFlBQUEsS0FBQSxVQUFBLFlBQUEsQ0FBQSxVQUFBO0FBQ0Usc0JBQUEsT0FBQSxLQUFBO0FBQ0EsY0FBQSxJQUFBLDZCQUFBLEtBQUEsRUFBQTtBQUFBLElBQWdELENBQUE7QUFBQSxFQUVwRCxDQUFBOzs7O0FDelNBLE1BQUksZ0JBQWdCLE1BQU07QUFBQSxJQUN4QixZQUFZLGNBQWM7QUFDeEIsVUFBSSxpQkFBaUIsY0FBYztBQUNqQyxhQUFLLFlBQVk7QUFDakIsYUFBSyxrQkFBa0IsQ0FBQyxHQUFHLGNBQWMsU0FBUztBQUNsRCxhQUFLLGdCQUFnQjtBQUNyQixhQUFLLGdCQUFnQjtBQUFBLE1BQzNCLE9BQVc7QUFDTCxjQUFNLFNBQVMsdUJBQXVCLEtBQUssWUFBWTtBQUN2RCxZQUFJLFVBQVU7QUFDWixnQkFBTSxJQUFJLG9CQUFvQixjQUFjLGtCQUFrQjtBQUNoRSxjQUFNLENBQUMsR0FBRyxVQUFVLFVBQVUsUUFBUSxJQUFJO0FBQzFDLHlCQUFpQixjQUFjLFFBQVE7QUFDdkMseUJBQWlCLGNBQWMsUUFBUTtBQUV2QyxhQUFLLGtCQUFrQixhQUFhLE1BQU0sQ0FBQyxRQUFRLE9BQU8sSUFBSSxDQUFDLFFBQVE7QUFDdkUsYUFBSyxnQkFBZ0I7QUFDckIsYUFBSyxnQkFBZ0I7QUFBQSxNQUMzQjtBQUFBLElBQ0E7QUFBQSxJQUNFLFNBQVMsS0FBSztBQUNaLFVBQUksS0FBSztBQUNQLGVBQU87QUFDVCxZQUFNLElBQUksT0FBTyxRQUFRLFdBQVcsSUFBSSxJQUFJLEdBQUcsSUFBSSxlQUFlLFdBQVcsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJO0FBQ2pHLGFBQU8sQ0FBQyxDQUFDLEtBQUssZ0JBQWdCLEtBQUssQ0FBQyxhQUFhO0FBQy9DLFlBQUksYUFBYTtBQUNmLGlCQUFPLEtBQUssWUFBWSxDQUFDO0FBQzNCLFlBQUksYUFBYTtBQUNmLGlCQUFPLEtBQUssYUFBYSxDQUFDO0FBQzVCLFlBQUksYUFBYTtBQUNmLGlCQUFPLEtBQUssWUFBWSxDQUFDO0FBQzNCLFlBQUksYUFBYTtBQUNmLGlCQUFPLEtBQUssV0FBVyxDQUFDO0FBQzFCLFlBQUksYUFBYTtBQUNmLGlCQUFPLEtBQUssV0FBVyxDQUFDO0FBQUEsTUFDaEMsQ0FBSztBQUFBLElBQ0w7QUFBQSxJQUNFLFlBQVksS0FBSztBQUNmLGFBQU8sSUFBSSxhQUFhLFdBQVcsS0FBSyxnQkFBZ0IsR0FBRztBQUFBLElBQy9EO0FBQUEsSUFDRSxhQUFhLEtBQUs7QUFDaEIsYUFBTyxJQUFJLGFBQWEsWUFBWSxLQUFLLGdCQUFnQixHQUFHO0FBQUEsSUFDaEU7QUFBQSxJQUNFLGdCQUFnQixLQUFLO0FBQ25CLFVBQUksQ0FBQyxLQUFLLGlCQUFpQixDQUFDLEtBQUs7QUFDL0IsZUFBTztBQUNULFlBQU0sc0JBQXNCO0FBQUEsUUFDMUIsS0FBSyxzQkFBc0IsS0FBSyxhQUFhO0FBQUEsUUFDN0MsS0FBSyxzQkFBc0IsS0FBSyxjQUFjLFFBQVEsU0FBUyxFQUFFLENBQUM7QUFBQSxNQUNuRTtBQUNELFlBQU0scUJBQXFCLEtBQUssc0JBQXNCLEtBQUssYUFBYTtBQUN4RSxhQUFPLENBQUMsQ0FBQyxvQkFBb0IsS0FBSyxDQUFDLFVBQVUsTUFBTSxLQUFLLElBQUksUUFBUSxDQUFDLEtBQUssbUJBQW1CLEtBQUssSUFBSSxRQUFRO0FBQUEsSUFDbEg7QUFBQSxJQUNFLFlBQVksS0FBSztBQUNmLFlBQU0sTUFBTSxxRUFBcUU7QUFBQSxJQUNyRjtBQUFBLElBQ0UsV0FBVyxLQUFLO0FBQ2QsWUFBTSxNQUFNLG9FQUFvRTtBQUFBLElBQ3BGO0FBQUEsSUFDRSxXQUFXLEtBQUs7QUFDZCxZQUFNLE1BQU0sb0VBQW9FO0FBQUEsSUFDcEY7QUFBQSxJQUNFLHNCQUFzQixTQUFTO0FBQzdCLFlBQU0sVUFBVSxLQUFLLGVBQWUsT0FBTztBQUMzQyxZQUFNLGdCQUFnQixRQUFRLFFBQVEsU0FBUyxJQUFJO0FBQ25ELGFBQU8sT0FBTyxJQUFJLGFBQWEsR0FBRztBQUFBLElBQ3RDO0FBQUEsSUFDRSxlQUFlLFFBQVE7QUFDckIsYUFBTyxPQUFPLFFBQVEsdUJBQXVCLE1BQU07QUFBQSxJQUN2RDtBQUFBLEVBQ0E7QUFDQSxNQUFJLGVBQWU7QUFDbkIsZUFBYSxZQUFZLENBQUMsUUFBUSxTQUFTLFFBQVEsT0FBTyxLQUFLO0FBQy9ELE1BQUksc0JBQXNCLGNBQWMsTUFBTTtBQUFBLElBQzVDLFlBQVksY0FBYyxRQUFRO0FBQ2hDLFlBQU0sMEJBQTBCLFlBQVksTUFBTSxNQUFNLEVBQUU7QUFBQSxJQUM5RDtBQUFBLEVBQ0E7QUFDQSxXQUFTLGlCQUFpQixjQUFjLFVBQVU7QUFDaEQsUUFBSSxDQUFDLGFBQWEsVUFBVSxTQUFTLFFBQVEsS0FBSyxhQUFhO0FBQzdELFlBQU0sSUFBSTtBQUFBLFFBQ1I7QUFBQSxRQUNBLEdBQUcsUUFBUSwwQkFBMEIsYUFBYSxVQUFVLEtBQUssSUFBSSxDQUFDO0FBQUEsTUFDdkU7QUFBQSxFQUNMO0FBQ0EsV0FBUyxpQkFBaUIsY0FBYyxVQUFVO0FBQ2hELFFBQUksU0FBUyxTQUFTLEdBQUc7QUFDdkIsWUFBTSxJQUFJLG9CQUFvQixjQUFjLGdDQUFnQztBQUM5RSxRQUFJLFNBQVMsU0FBUyxHQUFHLEtBQUssU0FBUyxTQUFTLEtBQUssQ0FBQyxTQUFTLFdBQVcsSUFBSTtBQUM1RSxZQUFNLElBQUk7QUFBQSxRQUNSO0FBQUEsUUFDQTtBQUFBLE1BQ0Q7QUFBQSxFQUNMOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OyIsInhfZ29vZ2xlX2lnbm9yZUxpc3QiOlswLDEsMiw1LDhdfQ==
