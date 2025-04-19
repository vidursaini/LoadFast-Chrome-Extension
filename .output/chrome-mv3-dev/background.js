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
            console.error("[LoadFast] No auth token available for deletion");
            throw new Error("No auth token available");
          }
          console.log(
            `[LoadFast] Deleting snippet (attempt ${retries + 1}/${MAX_RETRIES}): ${id}`
          );
          const deleteUrl = `${config.baseUrl}/api/snippets`;
          console.log(`[LoadFast] Delete URL: ${deleteUrl}`);
          const response = await fetch(deleteUrl, {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              Authorization: `Bearer ${authState.token}`,
              "Cache-Control": "no-cache, no-store"
            },
            credentials: "include",
            cache: "no-store",
            mode: "cors",
            body: JSON.stringify({ id })
            // Use { id: id } format expected by the backend
          });
          console.log(`[LoadFast] Delete response status: ${response.status}`);
          if (!response.ok) {
            const errorText = await response.text();
            console.error(`[LoadFast] Server error response: ${errorText}`);
            throw new Error(
              `Failed to delete snippet: ${response.statusText} - ${errorText}`
            );
          }
          const { snippets = [] } = await chrome.storage.local.get("snippets");
          console.log(
            `[LoadFast] Updating local storage after deletion. Before: ${snippets.length} snippets`
          );
          const updatedSnippets = snippets.filter(
            (snippet) => snippet.id !== id
          );
          console.log(
            `[LoadFast] After filtering: ${updatedSnippets.length} snippets`
          );
          await chrome.storage.local.set({ snippets: updatedSnippets });
          console.log(`[LoadFast] Local storage updated after deletion`);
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
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYmFja2dyb3VuZC5qcyIsInNvdXJjZXMiOlsiLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3d4dEAwLjIwLjBfQHR5cGVzK25vZGVAMjIuMTQuMF9qaXRpQDIuNC4yX2xpZ2h0bmluZ2Nzc0AxLjI5LjNfcm9sbHVwQDQuMzkuMF90ZXJzZXJANS4zOS4wX3lhbWxAMi43LjEvbm9kZV9tb2R1bGVzL3d4dC9kaXN0L3V0aWxzL2RlZmluZS1iYWNrZ3JvdW5kLm1qcyIsIi4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS9Ad3h0LWRlditicm93c2VyQDAuMC4zMTAvbm9kZV9tb2R1bGVzL0B3eHQtZGV2L2Jyb3dzZXIvc3JjL2luZGV4Lm1qcyIsIi4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS93eHRAMC4yMC4wX0B0eXBlcytub2RlQDIyLjE0LjBfaml0aUAyLjQuMl9saWdodG5pbmdjc3NAMS4yOS4zX3JvbGx1cEA0LjM5LjBfdGVyc2VyQDUuMzkuMF95YW1sQDIuNy4xL25vZGVfbW9kdWxlcy93eHQvZGlzdC9icm93c2VyLm1qcyIsIi4uLy4uL3NyYy9jb25maWcudHMiLCIuLi8uLi9zcmMvbGliL2F1dGgudHMiLCIuLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vZG9tcHVyaWZ5QDMuMi41L25vZGVfbW9kdWxlcy9kb21wdXJpZnkvZGlzdC9wdXJpZnkuZXMubWpzIiwiLi4vLi4vc3JjL2xpYi9zbmlwcGV0U2VydmljZS50cyIsIi4uLy4uL2VudHJ5cG9pbnRzL2JhY2tncm91bmQudHMiLCIuLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vQHdlYmV4dC1jb3JlK21hdGNoLXBhdHRlcm5zQDEuMC4zL25vZGVfbW9kdWxlcy9Ad2ViZXh0LWNvcmUvbWF0Y2gtcGF0dGVybnMvbGliL2luZGV4LmpzIl0sInNvdXJjZXNDb250ZW50IjpbImV4cG9ydCBmdW5jdGlvbiBkZWZpbmVCYWNrZ3JvdW5kKGFyZykge1xuICBpZiAoYXJnID09IG51bGwgfHwgdHlwZW9mIGFyZyA9PT0gXCJmdW5jdGlvblwiKSByZXR1cm4geyBtYWluOiBhcmcgfTtcbiAgcmV0dXJuIGFyZztcbn1cbiIsIi8vICNyZWdpb24gc25pcHBldFxuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBnbG9iYWxUaGlzLmJyb3dzZXI/LnJ1bnRpbWU/LmlkXG4gID8gZ2xvYmFsVGhpcy5icm93c2VyXG4gIDogZ2xvYmFsVGhpcy5jaHJvbWU7XG4vLyAjZW5kcmVnaW9uIHNuaXBwZXRcbiIsImltcG9ydCB7IGJyb3dzZXIgYXMgX2Jyb3dzZXIgfSBmcm9tIFwiQHd4dC1kZXYvYnJvd3NlclwiO1xuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBfYnJvd3NlcjtcbmV4cG9ydCB7fTtcbiIsIi8vIFlvdSBjYW4gdG9nZ2xlIHRoaXMgZHVyaW5nIGRldmVsb3BtZW50XG5leHBvcnQgY29uc3QgaXNEZXZlbG9wbWVudCA9IHByb2Nlc3MuZW52Lk5PREVfRU5WID09PSBcImRldmVsb3BtZW50XCI7XG5cbi8vIERlYnVnIG1vZGUgZm9yIGxvZ2dpbmcgLSB0cnVlIGluIGRldmVsb3BtZW50LCBmYWxzZSBpbiBwcm9kdWN0aW9uXG5leHBvcnQgY29uc3QgaXNEZWJ1ZyA9IHByb2Nlc3MuZW52Lk5PREVfRU5WICE9PSBcInByb2R1Y3Rpb25cIjtcblxuZXhwb3J0IGNvbnN0IGNvbmZpZyA9IHtcbiAgLy8gVXNlIGxvY2FsaG9zdCBpbiBkZXZlbG9wbWVudCwgcHJvZHVjdGlvbiBVUkwgb3RoZXJ3aXNlXG4gIGJhc2VVcmw6IGlzRGV2ZWxvcG1lbnQgPyBcImh0dHA6Ly9sb2NhbGhvc3Q6MzAwMFwiIDogXCJodHRwczovL2xvYWRmYXN0LnN0b3JlXCIsXG4gIGFsbG93ZWRPcmlnaW5zOiBpc0RldmVsb3BtZW50XG4gICAgPyBbXCJodHRwOi8vbG9jYWxob3N0OjMwMDBcIl1cbiAgICA6IFtcImh0dHBzOi8vbG9hZGZhc3Quc3RvcmVcIl0sXG4gIGRlYnVnOiBpc0RlYnVnLFxuICBhdXRoOiB7XG4gICAgZXh0ZW5zaW9uRW5kcG9pbnQ6IFwiL2FwaS9hdXRoL2V4dGVuc2lvblwiLFxuICAgIHJlZnJlc2hJbnRlcnZhbDogMzAgKiA2MCAqIDEwMDAsIC8vIDMwIG1pbnV0ZXMgaW4gbWlsbGlzZWNvbmRzXG4gIH0sXG59O1xuIiwiaW1wb3J0IHsgY29uZmlnIH0gZnJvbSBcIi4uL2NvbmZpZ1wiO1xuXG4vLyBHZXQgdGhlIGJhc2UgVVJMIGJhc2VkIG9uIGVudmlyb25tZW50XG5jb25zdCBnZXRCYXNlVXJsID0gKCkgPT4ge1xuICAvLyBJbiBkZXZlbG9wbWVudCwgdXNlIGxvY2FsaG9zdFxuICBpZiAocHJvY2Vzcy5lbnYuTk9ERV9FTlYgPT09IFwiZGV2ZWxvcG1lbnRcIikge1xuICAgIHJldHVybiBcImh0dHA6Ly9sb2NhbGhvc3Q6MzAwMFwiO1xuICB9XG4gIC8vIEluIHByb2R1Y3Rpb24sIHVzZSB5b3VyIGFjdHVhbCBkb21haW5cbiAgcmV0dXJuIFwiaHR0cHM6Ly9sb2FkZmFzdC5zdG9yZVwiO1xufTtcblxuZXhwb3J0IGludGVyZmFjZSBBdXRoU3RhdGUge1xuICBpc0F1dGhlbnRpY2F0ZWQ6IGJvb2xlYW47XG4gIHRva2VuOiBzdHJpbmcgfCBudWxsO1xuICB1c2VyRW1haWw/OiBzdHJpbmc7XG4gIGhhc0FjY2VzczogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHZlcmlmeVRva2VuKHRva2VuOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgY29uc3QgTUFYX1JFVFJJRVMgPSAzO1xuICBjb25zdCBSRVRSWV9ERUxBWSA9IDEwMDA7IC8vIDEgc2Vjb25kXG5cbiAgbGV0IHJldHJpZXMgPSAwO1xuXG4gIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICB0cnkge1xuICAgICAgY29uc29sZS5sb2coXG4gICAgICAgIGBbTG9hZEZhc3RdIFZlcmlmeWluZyB0b2tlbiB3aXRoIHNlcnZlci4uLiAoYXR0ZW1wdCAke1xuICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgIH0vJHtNQVhfUkVUUklFU30pYFxuICAgICAgKTtcbiAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS90b2tlbmAsIHtcbiAgICAgICAgbWV0aG9kOiBcIkdFVFwiLFxuICAgICAgICBoZWFkZXJzOiB7XG4gICAgICAgICAgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIsXG4gICAgICAgICAgQWNjZXB0OiBcImFwcGxpY2F0aW9uL2pzb25cIixcbiAgICAgICAgICBcIngtYXBpLXRva2VuXCI6IHRva2VuLFxuICAgICAgICAgIC8vIEFkZCBjYWNoZSBjb250cm9sIGhlYWRlclxuICAgICAgICAgIFwiQ2FjaGUtQ29udHJvbFwiOiBcIm5vLWNhY2hlLCBuby1zdG9yZVwiLFxuICAgICAgICB9LFxuICAgICAgICAvLyBBZGQgY3JlZGVudGlhbHMgdG8gZW5zdXJlIGNvb2tpZXMgYXJlIHNlbnRcbiAgICAgICAgY3JlZGVudGlhbHM6IFwiaW5jbHVkZVwiLFxuICAgICAgICAvLyBEaXNhYmxlIGNhY2hlXG4gICAgICAgIGNhY2hlOiBcIm5vLXN0b3JlXCIsXG4gICAgICAgIC8vIEFkZCBtb2RlIHRvIGhhbmRsZSBDT1JTXG4gICAgICAgIG1vZGU6IFwiY29yc1wiLFxuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCByZXNwb25zZS5qc29uKCk7XG4gICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gVG9rZW4gdmVyaWZpY2F0aW9uIHJlc3BvbnNlOlwiLCBkYXRhKTtcblxuICAgICAgaWYgKCFyZXNwb25zZS5vaykge1xuICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBUb2tlbiB2ZXJpZmljYXRpb24gZmFpbGVkOlwiLCBkYXRhKTtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuXG4gICAgICAvLyBDaGVjayBmb3IgdmFsaWQgcmVzcG9uc2UgYWNjb3JkaW5nIHRvIHNlcnZlciBpbXBsZW1lbnRhdGlvblxuICAgICAgY29uc3QgaXNWYWxpZCA9ICEhKGRhdGEudXNlcklkICYmIGRhdGEuaGFzQWNjZXNzKTtcblxuICAgICAgaWYgKGlzVmFsaWQpIHtcbiAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWVkIHN1Y2Nlc3NmdWxseVwiKTtcbiAgICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KHtcbiAgICAgICAgICBpc0F1dGhlbnRpY2F0ZWQ6IHRydWUsXG4gICAgICAgICAgdG9rZW4sXG4gICAgICAgICAgdXNlckVtYWlsOiBkYXRhLmVtYWlsIHx8IFwiVXNlclwiLFxuICAgICAgICAgIGhhc0FjY2VzczogdHJ1ZSxcbiAgICAgICAgfSk7XG5cbiAgICAgICAgLy8gTm90aWZ5IFVJIG9mIHN1Y2Nlc3NmdWwgYXV0aGVudGljYXRpb25cbiAgICAgICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2Uoe1xuICAgICAgICAgIHR5cGU6IFwiVVBEQVRFX0FVVEhfU1RBVFVTXCIsXG4gICAgICAgICAgaXNBdXRoZW50aWNhdGVkOiB0cnVlLFxuICAgICAgICB9KTtcblxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cblxuICAgICAgY29uc29sZS5sb2coXG4gICAgICAgIFwiW0xvYWRGYXN0XSBUb2tlbiBpbnZhbGlkIG9yIHVzZXIgZG9lcyBub3QgaGF2ZSBhY2Nlc3M6XCIsXG4gICAgICAgIGRhdGFcbiAgICAgICk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIHJldHJpZXMrKztcbiAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgIGBbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWNhdGlvbiBlcnJvciAoYXR0ZW1wdCAke3JldHJpZXN9LyR7TUFYX1JFVFJJRVN9KTpgLFxuICAgICAgICBlcnJvclxuICAgICAgKTtcblxuICAgICAgLy8gTG9nIGRldGFpbGVkIG5ldHdvcmsgZXJyb3IgaW5mb3JtYXRpb25cbiAgICAgIGlmIChlcnJvciBpbnN0YW5jZW9mIFR5cGVFcnJvciAmJiBlcnJvci5tZXNzYWdlID09PSBcIkZhaWxlZCB0byBmZXRjaFwiKSB7XG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBOZXR3b3JrIGVycm9yIC0gdGhpcyBjb3VsZCBiZSBkdWUgdG86XCIpO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIi0gQ09SUyBpc3N1ZXM6IFRoZSBzZXJ2ZXIgbWF5IG5vdCBhbGxvdyByZXF1ZXN0cyBmcm9tIHRoZSBleHRlbnNpb25cIlxuICAgICAgICApO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIi0gQ2xvdWRmbGFyZSBibG9ja2luZzogU2VjdXJpdHkgcnVsZXMgbWF5IGJlIGJsb2NraW5nIHRoZSByZXF1ZXN0XCJcbiAgICAgICAgKTtcbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgXCItIFNlcnZlciB1bnJlYWNoYWJsZTogVGhlIHNlcnZlciBtaWdodCBiZSBkb3duIG9yIEROUyBpc3N1ZXNcIlxuICAgICAgICApO1xuICAgICAgfVxuXG4gICAgICBpZiAocmV0cmllcyA+PSBNQVhfUkVUUklFUykge1xuICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBNYXhpbXVtIHJldHJ5IGF0dGVtcHRzIHJlYWNoZWRcIik7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgLy8gV2FpdCBiZWZvcmUgcmV0cnlpbmdcbiAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PlxuICAgICAgICBzZXRUaW1lb3V0KHJlc29sdmUsIFJFVFJZX0RFTEFZICogTWF0aC5wb3coMiwgcmV0cmllcyAtIDEpKVxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICByZXR1cm4gZmFsc2U7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBjaGVja0F1dGhTdGF0dXMoKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIENoZWNraW5nIGF1dGggc3RhdHVzLi4uXCIpO1xuICAgIGNvbnN0IHN0YXRlID0gYXdhaXQgZ2V0QXV0aFN0YXRlKCk7XG5cbiAgICBpZiAoIXN0YXRlLnRva2VuKSB7XG4gICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gTm8gYXV0aCB0b2tlbiBmb3VuZFwiKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBpZiAoIXN0YXRlLmlzQXV0aGVudGljYXRlZCkge1xuICAgICAgY29uc3QgaXNWYWxpZCA9IGF3YWl0IHZlcmlmeVRva2VuKHN0YXRlLnRva2VuKTtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBBdXRoIHN0YXR1czpcIiwgeyBpc1ZhbGlkIH0pO1xuXG4gICAgICBjaHJvbWUucnVudGltZS5zZW5kTWVzc2FnZSh7XG4gICAgICAgIHR5cGU6IFwiVVBEQVRFX0FVVEhfU1RBVFVTXCIsXG4gICAgICAgIGlzQXV0aGVudGljYXRlZDogaXNWYWxpZCxcbiAgICAgIH0pO1xuXG4gICAgICBpZiAoIWlzVmFsaWQpIHtcbiAgICAgICAgYXdhaXQgY2xlYXJBdXRoU3RhdGUoKTtcbiAgICAgIH1cblxuICAgICAgcmV0dXJuIGlzVmFsaWQ7XG4gICAgfVxuXG4gICAgcmV0dXJuIHRydWU7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gQXV0aCBzdGF0dXMgY2hlY2sgZXJyb3I6XCIsIGVycm9yKTtcbiAgICBhd2FpdCBjbGVhckF1dGhTdGF0ZSgpO1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gYXV0aGVudGljYXRlRXh0ZW5zaW9uKFxuICBzaG91bGRPcGVuU2V0dGluZ3M6IGJvb2xlYW4gPSBmYWxzZVxuKTogUHJvbWlzZTxib29sZWFuPiB7XG4gIHRyeSB7XG4gICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEF1dGhlbnRpY2F0aW5nIGV4dGVuc2lvbi4uLlwiKTtcbiAgICBjb25zdCBzdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuXG4gICAgLy8gSWYgd2UgaGF2ZSBhIHRva2VuLCB2ZXJpZnkgaXRcbiAgICBpZiAoc3RhdGUudG9rZW4pIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBGb3VuZCBzdG9yZWQgdG9rZW4sIHZlcmlmeWluZy4uLlwiKTtcbiAgICAgIGNvbnN0IGlzVmFsaWQgPSBhd2FpdCB2ZXJpZnlUb2tlbihzdGF0ZS50b2tlbik7XG4gICAgICBpZiAoaXNWYWxpZCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBPbmx5IG9wZW4gc2V0dGluZ3MgcGFnZSBpZiBleHBsaWNpdGx5IHJlcXVlc3RlZFxuICAgIGlmIChzaG91bGRPcGVuU2V0dGluZ3MpIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBObyB2YWxpZCB0b2tlbiwgcmVkaXJlY3RpbmcgdG8gc2V0dGluZ3MgcGFnZVwiKTtcbiAgICAgIGNvbnN0IHNldHRpbmdzVXJsID0gYCR7Y29uZmlnLmJhc2VVcmx9L3NldHRpbmdzYDtcbiAgICAgIGF3YWl0IGNocm9tZS50YWJzLmNyZWF0ZSh7IHVybDogc2V0dGluZ3NVcmwgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBObyB2YWxpZCB0b2tlbiwgYnV0IHNraXBwaW5nIHJlZGlyZWN0XCIpO1xuICAgIH1cblxuICAgIC8vIENsZWFyIGF1dGggc3RhdGUgc2luY2Ugd2UgZG9uJ3QgaGF2ZSBhIHZhbGlkIHRva2VuXG4gICAgYXdhaXQgY2xlYXJBdXRoU3RhdGUoKTtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gQXV0aGVudGljYXRpb24gZXJyb3I6XCIsIGVycm9yKTtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGdldEF1dGhTdGF0ZSgpOiBQcm9taXNlPEF1dGhTdGF0ZT4ge1xuICB0cnkge1xuICAgIGNvbnN0IHN0YXRlID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFtcbiAgICAgIFwiaXNBdXRoZW50aWNhdGVkXCIsXG4gICAgICBcInRva2VuXCIsXG4gICAgICBcInVzZXJFbWFpbFwiLFxuICAgICAgXCJoYXNBY2Nlc3NcIixcbiAgICBdKTtcblxuICAgIHJldHVybiB7XG4gICAgICBpc0F1dGhlbnRpY2F0ZWQ6ICEhc3RhdGUudG9rZW4sXG4gICAgICB0b2tlbjogc3RhdGUudG9rZW4gfHwgbnVsbCxcbiAgICAgIHVzZXJFbWFpbDogc3RhdGUudXNlckVtYWlsLFxuICAgICAgaGFzQWNjZXNzOiAhIXN0YXRlLmhhc0FjY2VzcyxcbiAgICB9O1xuICB9IGNhdGNoIChlcnJvcikge1xuICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIGdldHRpbmcgYXV0aCBzdGF0ZTpcIiwgZXJyb3IpO1xuICAgIHJldHVybiB7XG4gICAgICBpc0F1dGhlbnRpY2F0ZWQ6IGZhbHNlLFxuICAgICAgdG9rZW46IG51bGwsXG4gICAgICBoYXNBY2Nlc3M6IGZhbHNlLFxuICAgIH07XG4gIH1cbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGNsZWFyQXV0aFN0YXRlKCk6IFByb21pc2U8dm9pZD4ge1xuICB0cnkge1xuICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnJlbW92ZShbXG4gICAgICBcImlzQXV0aGVudGljYXRlZFwiLFxuICAgICAgXCJ0b2tlblwiLFxuICAgICAgXCJ1c2VyRW1haWxcIixcbiAgICAgIFwiaGFzQWNjZXNzXCIsXG4gICAgXSk7XG4gICAgY2hyb21lLnJ1bnRpbWUuc2VuZE1lc3NhZ2Uoe1xuICAgICAgdHlwZTogXCJVUERBVEVfQVVUSF9TVEFUVVNcIixcbiAgICAgIGlzQXV0aGVudGljYXRlZDogZmFsc2UsXG4gICAgfSk7XG4gIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3IgY2xlYXJpbmcgYXV0aCBzdGF0ZTpcIiwgZXJyb3IpO1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzZXRBdXRoVG9rZW4odG9rZW46IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAvLyBLZWVwaW5nIHRoaXMgZm9yIGJhY2t3YXJkIGNvbXBhdGliaWxpdHksIGJ1dCB1c2luZyB2ZXJpZnlUb2tlbiBpbnN0ZWFkXG4gIGF3YWl0IHZlcmlmeVRva2VuKHRva2VuKTtcbn1cbiIsIi8qISBAbGljZW5zZSBET01QdXJpZnkgMy4yLjUgfCAoYykgQ3VyZTUzIGFuZCBvdGhlciBjb250cmlidXRvcnMgfCBSZWxlYXNlZCB1bmRlciB0aGUgQXBhY2hlIGxpY2Vuc2UgMi4wIGFuZCBNb3ppbGxhIFB1YmxpYyBMaWNlbnNlIDIuMCB8IGdpdGh1Yi5jb20vY3VyZTUzL0RPTVB1cmlmeS9ibG9iLzMuMi41L0xJQ0VOU0UgKi9cblxuY29uc3Qge1xuICBlbnRyaWVzLFxuICBzZXRQcm90b3R5cGVPZixcbiAgaXNGcm96ZW4sXG4gIGdldFByb3RvdHlwZU9mLFxuICBnZXRPd25Qcm9wZXJ0eURlc2NyaXB0b3Jcbn0gPSBPYmplY3Q7XG5sZXQge1xuICBmcmVlemUsXG4gIHNlYWwsXG4gIGNyZWF0ZVxufSA9IE9iamVjdDsgLy8gZXNsaW50LWRpc2FibGUtbGluZSBpbXBvcnQvbm8tbXV0YWJsZS1leHBvcnRzXG5sZXQge1xuICBhcHBseSxcbiAgY29uc3RydWN0XG59ID0gdHlwZW9mIFJlZmxlY3QgIT09ICd1bmRlZmluZWQnICYmIFJlZmxlY3Q7XG5pZiAoIWZyZWV6ZSkge1xuICBmcmVlemUgPSBmdW5jdGlvbiBmcmVlemUoeCkge1xuICAgIHJldHVybiB4O1xuICB9O1xufVxuaWYgKCFzZWFsKSB7XG4gIHNlYWwgPSBmdW5jdGlvbiBzZWFsKHgpIHtcbiAgICByZXR1cm4geDtcbiAgfTtcbn1cbmlmICghYXBwbHkpIHtcbiAgYXBwbHkgPSBmdW5jdGlvbiBhcHBseShmdW4sIHRoaXNWYWx1ZSwgYXJncykge1xuICAgIHJldHVybiBmdW4uYXBwbHkodGhpc1ZhbHVlLCBhcmdzKTtcbiAgfTtcbn1cbmlmICghY29uc3RydWN0KSB7XG4gIGNvbnN0cnVjdCA9IGZ1bmN0aW9uIGNvbnN0cnVjdChGdW5jLCBhcmdzKSB7XG4gICAgcmV0dXJuIG5ldyBGdW5jKC4uLmFyZ3MpO1xuICB9O1xufVxuY29uc3QgYXJyYXlGb3JFYWNoID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUuZm9yRWFjaCk7XG5jb25zdCBhcnJheUxhc3RJbmRleE9mID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUubGFzdEluZGV4T2YpO1xuY29uc3QgYXJyYXlQb3AgPSB1bmFwcGx5KEFycmF5LnByb3RvdHlwZS5wb3ApO1xuY29uc3QgYXJyYXlQdXNoID0gdW5hcHBseShBcnJheS5wcm90b3R5cGUucHVzaCk7XG5jb25zdCBhcnJheVNwbGljZSA9IHVuYXBwbHkoQXJyYXkucHJvdG90eXBlLnNwbGljZSk7XG5jb25zdCBzdHJpbmdUb0xvd2VyQ2FzZSA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS50b0xvd2VyQ2FzZSk7XG5jb25zdCBzdHJpbmdUb1N0cmluZyA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS50b1N0cmluZyk7XG5jb25zdCBzdHJpbmdNYXRjaCA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS5tYXRjaCk7XG5jb25zdCBzdHJpbmdSZXBsYWNlID0gdW5hcHBseShTdHJpbmcucHJvdG90eXBlLnJlcGxhY2UpO1xuY29uc3Qgc3RyaW5nSW5kZXhPZiA9IHVuYXBwbHkoU3RyaW5nLnByb3RvdHlwZS5pbmRleE9mKTtcbmNvbnN0IHN0cmluZ1RyaW0gPSB1bmFwcGx5KFN0cmluZy5wcm90b3R5cGUudHJpbSk7XG5jb25zdCBvYmplY3RIYXNPd25Qcm9wZXJ0eSA9IHVuYXBwbHkoT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eSk7XG5jb25zdCByZWdFeHBUZXN0ID0gdW5hcHBseShSZWdFeHAucHJvdG90eXBlLnRlc3QpO1xuY29uc3QgdHlwZUVycm9yQ3JlYXRlID0gdW5jb25zdHJ1Y3QoVHlwZUVycm9yKTtcbi8qKlxuICogQ3JlYXRlcyBhIG5ldyBmdW5jdGlvbiB0aGF0IGNhbGxzIHRoZSBnaXZlbiBmdW5jdGlvbiB3aXRoIGEgc3BlY2lmaWVkIHRoaXNBcmcgYW5kIGFyZ3VtZW50cy5cbiAqXG4gKiBAcGFyYW0gZnVuYyAtIFRoZSBmdW5jdGlvbiB0byBiZSB3cmFwcGVkIGFuZCBjYWxsZWQuXG4gKiBAcmV0dXJucyBBIG5ldyBmdW5jdGlvbiB0aGF0IGNhbGxzIHRoZSBnaXZlbiBmdW5jdGlvbiB3aXRoIGEgc3BlY2lmaWVkIHRoaXNBcmcgYW5kIGFyZ3VtZW50cy5cbiAqL1xuZnVuY3Rpb24gdW5hcHBseShmdW5jKSB7XG4gIHJldHVybiBmdW5jdGlvbiAodGhpc0FyZykge1xuICAgIGlmICh0aGlzQXJnIGluc3RhbmNlb2YgUmVnRXhwKSB7XG4gICAgICB0aGlzQXJnLmxhc3RJbmRleCA9IDA7XG4gICAgfVxuICAgIGZvciAodmFyIF9sZW4gPSBhcmd1bWVudHMubGVuZ3RoLCBhcmdzID0gbmV3IEFycmF5KF9sZW4gPiAxID8gX2xlbiAtIDEgOiAwKSwgX2tleSA9IDE7IF9rZXkgPCBfbGVuOyBfa2V5KyspIHtcbiAgICAgIGFyZ3NbX2tleSAtIDFdID0gYXJndW1lbnRzW19rZXldO1xuICAgIH1cbiAgICByZXR1cm4gYXBwbHkoZnVuYywgdGhpc0FyZywgYXJncyk7XG4gIH07XG59XG4vKipcbiAqIENyZWF0ZXMgYSBuZXcgZnVuY3Rpb24gdGhhdCBjb25zdHJ1Y3RzIGFuIGluc3RhbmNlIG9mIHRoZSBnaXZlbiBjb25zdHJ1Y3RvciBmdW5jdGlvbiB3aXRoIHRoZSBwcm92aWRlZCBhcmd1bWVudHMuXG4gKlxuICogQHBhcmFtIGZ1bmMgLSBUaGUgY29uc3RydWN0b3IgZnVuY3Rpb24gdG8gYmUgd3JhcHBlZCBhbmQgY2FsbGVkLlxuICogQHJldHVybnMgQSBuZXcgZnVuY3Rpb24gdGhhdCBjb25zdHJ1Y3RzIGFuIGluc3RhbmNlIG9mIHRoZSBnaXZlbiBjb25zdHJ1Y3RvciBmdW5jdGlvbiB3aXRoIHRoZSBwcm92aWRlZCBhcmd1bWVudHMuXG4gKi9cbmZ1bmN0aW9uIHVuY29uc3RydWN0KGZ1bmMpIHtcbiAgcmV0dXJuIGZ1bmN0aW9uICgpIHtcbiAgICBmb3IgKHZhciBfbGVuMiA9IGFyZ3VtZW50cy5sZW5ndGgsIGFyZ3MgPSBuZXcgQXJyYXkoX2xlbjIpLCBfa2V5MiA9IDA7IF9rZXkyIDwgX2xlbjI7IF9rZXkyKyspIHtcbiAgICAgIGFyZ3NbX2tleTJdID0gYXJndW1lbnRzW19rZXkyXTtcbiAgICB9XG4gICAgcmV0dXJuIGNvbnN0cnVjdChmdW5jLCBhcmdzKTtcbiAgfTtcbn1cbi8qKlxuICogQWRkIHByb3BlcnRpZXMgdG8gYSBsb29rdXAgdGFibGVcbiAqXG4gKiBAcGFyYW0gc2V0IC0gVGhlIHNldCB0byB3aGljaCBlbGVtZW50cyB3aWxsIGJlIGFkZGVkLlxuICogQHBhcmFtIGFycmF5IC0gVGhlIGFycmF5IGNvbnRhaW5pbmcgZWxlbWVudHMgdG8gYmUgYWRkZWQgdG8gdGhlIHNldC5cbiAqIEBwYXJhbSB0cmFuc2Zvcm1DYXNlRnVuYyAtIEFuIG9wdGlvbmFsIGZ1bmN0aW9uIHRvIHRyYW5zZm9ybSB0aGUgY2FzZSBvZiBlYWNoIGVsZW1lbnQgYmVmb3JlIGFkZGluZyB0byB0aGUgc2V0LlxuICogQHJldHVybnMgVGhlIG1vZGlmaWVkIHNldCB3aXRoIGFkZGVkIGVsZW1lbnRzLlxuICovXG5mdW5jdGlvbiBhZGRUb1NldChzZXQsIGFycmF5KSB7XG4gIGxldCB0cmFuc2Zvcm1DYXNlRnVuYyA9IGFyZ3VtZW50cy5sZW5ndGggPiAyICYmIGFyZ3VtZW50c1syXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzJdIDogc3RyaW5nVG9Mb3dlckNhc2U7XG4gIGlmIChzZXRQcm90b3R5cGVPZikge1xuICAgIC8vIE1ha2UgJ2luJyBhbmQgdHJ1dGh5IGNoZWNrcyBsaWtlIEJvb2xlYW4oc2V0LmNvbnN0cnVjdG9yKVxuICAgIC8vIGluZGVwZW5kZW50IG9mIGFueSBwcm9wZXJ0aWVzIGRlZmluZWQgb24gT2JqZWN0LnByb3RvdHlwZS5cbiAgICAvLyBQcmV2ZW50IHByb3RvdHlwZSBzZXR0ZXJzIGZyb20gaW50ZXJjZXB0aW5nIHNldCBhcyBhIHRoaXMgdmFsdWUuXG4gICAgc2V0UHJvdG90eXBlT2Yoc2V0LCBudWxsKTtcbiAgfVxuICBsZXQgbCA9IGFycmF5Lmxlbmd0aDtcbiAgd2hpbGUgKGwtLSkge1xuICAgIGxldCBlbGVtZW50ID0gYXJyYXlbbF07XG4gICAgaWYgKHR5cGVvZiBlbGVtZW50ID09PSAnc3RyaW5nJykge1xuICAgICAgY29uc3QgbGNFbGVtZW50ID0gdHJhbnNmb3JtQ2FzZUZ1bmMoZWxlbWVudCk7XG4gICAgICBpZiAobGNFbGVtZW50ICE9PSBlbGVtZW50KSB7XG4gICAgICAgIC8vIENvbmZpZyBwcmVzZXRzIChlLmcuIHRhZ3MuanMsIGF0dHJzLmpzKSBhcmUgaW1tdXRhYmxlLlxuICAgICAgICBpZiAoIWlzRnJvemVuKGFycmF5KSkge1xuICAgICAgICAgIGFycmF5W2xdID0gbGNFbGVtZW50O1xuICAgICAgICB9XG4gICAgICAgIGVsZW1lbnQgPSBsY0VsZW1lbnQ7XG4gICAgICB9XG4gICAgfVxuICAgIHNldFtlbGVtZW50XSA9IHRydWU7XG4gIH1cbiAgcmV0dXJuIHNldDtcbn1cbi8qKlxuICogQ2xlYW4gdXAgYW4gYXJyYXkgdG8gaGFyZGVuIGFnYWluc3QgQ1NQUFxuICpcbiAqIEBwYXJhbSBhcnJheSAtIFRoZSBhcnJheSB0byBiZSBjbGVhbmVkLlxuICogQHJldHVybnMgVGhlIGNsZWFuZWQgdmVyc2lvbiBvZiB0aGUgYXJyYXlcbiAqL1xuZnVuY3Rpb24gY2xlYW5BcnJheShhcnJheSkge1xuICBmb3IgKGxldCBpbmRleCA9IDA7IGluZGV4IDwgYXJyYXkubGVuZ3RoOyBpbmRleCsrKSB7XG4gICAgY29uc3QgaXNQcm9wZXJ0eUV4aXN0ID0gb2JqZWN0SGFzT3duUHJvcGVydHkoYXJyYXksIGluZGV4KTtcbiAgICBpZiAoIWlzUHJvcGVydHlFeGlzdCkge1xuICAgICAgYXJyYXlbaW5kZXhdID0gbnVsbDtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGFycmF5O1xufVxuLyoqXG4gKiBTaGFsbG93IGNsb25lIGFuIG9iamVjdFxuICpcbiAqIEBwYXJhbSBvYmplY3QgLSBUaGUgb2JqZWN0IHRvIGJlIGNsb25lZC5cbiAqIEByZXR1cm5zIEEgbmV3IG9iamVjdCB0aGF0IGNvcGllcyB0aGUgb3JpZ2luYWwuXG4gKi9cbmZ1bmN0aW9uIGNsb25lKG9iamVjdCkge1xuICBjb25zdCBuZXdPYmplY3QgPSBjcmVhdGUobnVsbCk7XG4gIGZvciAoY29uc3QgW3Byb3BlcnR5LCB2YWx1ZV0gb2YgZW50cmllcyhvYmplY3QpKSB7XG4gICAgY29uc3QgaXNQcm9wZXJ0eUV4aXN0ID0gb2JqZWN0SGFzT3duUHJvcGVydHkob2JqZWN0LCBwcm9wZXJ0eSk7XG4gICAgaWYgKGlzUHJvcGVydHlFeGlzdCkge1xuICAgICAgaWYgKEFycmF5LmlzQXJyYXkodmFsdWUpKSB7XG4gICAgICAgIG5ld09iamVjdFtwcm9wZXJ0eV0gPSBjbGVhbkFycmF5KHZhbHVlKTtcbiAgICAgIH0gZWxzZSBpZiAodmFsdWUgJiYgdHlwZW9mIHZhbHVlID09PSAnb2JqZWN0JyAmJiB2YWx1ZS5jb25zdHJ1Y3RvciA9PT0gT2JqZWN0KSB7XG4gICAgICAgIG5ld09iamVjdFtwcm9wZXJ0eV0gPSBjbG9uZSh2YWx1ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBuZXdPYmplY3RbcHJvcGVydHldID0gdmFsdWU7XG4gICAgICB9XG4gICAgfVxuICB9XG4gIHJldHVybiBuZXdPYmplY3Q7XG59XG4vKipcbiAqIFRoaXMgbWV0aG9kIGF1dG9tYXRpY2FsbHkgY2hlY2tzIGlmIHRoZSBwcm9wIGlzIGZ1bmN0aW9uIG9yIGdldHRlciBhbmQgYmVoYXZlcyBhY2NvcmRpbmdseS5cbiAqXG4gKiBAcGFyYW0gb2JqZWN0IC0gVGhlIG9iamVjdCB0byBsb29rIHVwIHRoZSBnZXR0ZXIgZnVuY3Rpb24gaW4gaXRzIHByb3RvdHlwZSBjaGFpbi5cbiAqIEBwYXJhbSBwcm9wIC0gVGhlIHByb3BlcnR5IG5hbWUgZm9yIHdoaWNoIHRvIGZpbmQgdGhlIGdldHRlciBmdW5jdGlvbi5cbiAqIEByZXR1cm5zIFRoZSBnZXR0ZXIgZnVuY3Rpb24gZm91bmQgaW4gdGhlIHByb3RvdHlwZSBjaGFpbiBvciBhIGZhbGxiYWNrIGZ1bmN0aW9uLlxuICovXG5mdW5jdGlvbiBsb29rdXBHZXR0ZXIob2JqZWN0LCBwcm9wKSB7XG4gIHdoaWxlIChvYmplY3QgIT09IG51bGwpIHtcbiAgICBjb25zdCBkZXNjID0gZ2V0T3duUHJvcGVydHlEZXNjcmlwdG9yKG9iamVjdCwgcHJvcCk7XG4gICAgaWYgKGRlc2MpIHtcbiAgICAgIGlmIChkZXNjLmdldCkge1xuICAgICAgICByZXR1cm4gdW5hcHBseShkZXNjLmdldCk7XG4gICAgICB9XG4gICAgICBpZiAodHlwZW9mIGRlc2MudmFsdWUgPT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgcmV0dXJuIHVuYXBwbHkoZGVzYy52YWx1ZSk7XG4gICAgICB9XG4gICAgfVxuICAgIG9iamVjdCA9IGdldFByb3RvdHlwZU9mKG9iamVjdCk7XG4gIH1cbiAgZnVuY3Rpb24gZmFsbGJhY2tWYWx1ZSgpIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICByZXR1cm4gZmFsbGJhY2tWYWx1ZTtcbn1cblxuY29uc3QgaHRtbCQxID0gZnJlZXplKFsnYScsICdhYmJyJywgJ2Fjcm9ueW0nLCAnYWRkcmVzcycsICdhcmVhJywgJ2FydGljbGUnLCAnYXNpZGUnLCAnYXVkaW8nLCAnYicsICdiZGknLCAnYmRvJywgJ2JpZycsICdibGluaycsICdibG9ja3F1b3RlJywgJ2JvZHknLCAnYnInLCAnYnV0dG9uJywgJ2NhbnZhcycsICdjYXB0aW9uJywgJ2NlbnRlcicsICdjaXRlJywgJ2NvZGUnLCAnY29sJywgJ2NvbGdyb3VwJywgJ2NvbnRlbnQnLCAnZGF0YScsICdkYXRhbGlzdCcsICdkZCcsICdkZWNvcmF0b3InLCAnZGVsJywgJ2RldGFpbHMnLCAnZGZuJywgJ2RpYWxvZycsICdkaXInLCAnZGl2JywgJ2RsJywgJ2R0JywgJ2VsZW1lbnQnLCAnZW0nLCAnZmllbGRzZXQnLCAnZmlnY2FwdGlvbicsICdmaWd1cmUnLCAnZm9udCcsICdmb290ZXInLCAnZm9ybScsICdoMScsICdoMicsICdoMycsICdoNCcsICdoNScsICdoNicsICdoZWFkJywgJ2hlYWRlcicsICdoZ3JvdXAnLCAnaHInLCAnaHRtbCcsICdpJywgJ2ltZycsICdpbnB1dCcsICdpbnMnLCAna2JkJywgJ2xhYmVsJywgJ2xlZ2VuZCcsICdsaScsICdtYWluJywgJ21hcCcsICdtYXJrJywgJ21hcnF1ZWUnLCAnbWVudScsICdtZW51aXRlbScsICdtZXRlcicsICduYXYnLCAnbm9icicsICdvbCcsICdvcHRncm91cCcsICdvcHRpb24nLCAnb3V0cHV0JywgJ3AnLCAncGljdHVyZScsICdwcmUnLCAncHJvZ3Jlc3MnLCAncScsICdycCcsICdydCcsICdydWJ5JywgJ3MnLCAnc2FtcCcsICdzZWN0aW9uJywgJ3NlbGVjdCcsICdzaGFkb3cnLCAnc21hbGwnLCAnc291cmNlJywgJ3NwYWNlcicsICdzcGFuJywgJ3N0cmlrZScsICdzdHJvbmcnLCAnc3R5bGUnLCAnc3ViJywgJ3N1bW1hcnknLCAnc3VwJywgJ3RhYmxlJywgJ3Rib2R5JywgJ3RkJywgJ3RlbXBsYXRlJywgJ3RleHRhcmVhJywgJ3Rmb290JywgJ3RoJywgJ3RoZWFkJywgJ3RpbWUnLCAndHInLCAndHJhY2snLCAndHQnLCAndScsICd1bCcsICd2YXInLCAndmlkZW8nLCAnd2JyJ10pO1xuY29uc3Qgc3ZnJDEgPSBmcmVlemUoWydzdmcnLCAnYScsICdhbHRnbHlwaCcsICdhbHRnbHlwaGRlZicsICdhbHRnbHlwaGl0ZW0nLCAnYW5pbWF0ZWNvbG9yJywgJ2FuaW1hdGVtb3Rpb24nLCAnYW5pbWF0ZXRyYW5zZm9ybScsICdjaXJjbGUnLCAnY2xpcHBhdGgnLCAnZGVmcycsICdkZXNjJywgJ2VsbGlwc2UnLCAnZmlsdGVyJywgJ2ZvbnQnLCAnZycsICdnbHlwaCcsICdnbHlwaHJlZicsICdoa2VybicsICdpbWFnZScsICdsaW5lJywgJ2xpbmVhcmdyYWRpZW50JywgJ21hcmtlcicsICdtYXNrJywgJ21ldGFkYXRhJywgJ21wYXRoJywgJ3BhdGgnLCAncGF0dGVybicsICdwb2x5Z29uJywgJ3BvbHlsaW5lJywgJ3JhZGlhbGdyYWRpZW50JywgJ3JlY3QnLCAnc3RvcCcsICdzdHlsZScsICdzd2l0Y2gnLCAnc3ltYm9sJywgJ3RleHQnLCAndGV4dHBhdGgnLCAndGl0bGUnLCAndHJlZicsICd0c3BhbicsICd2aWV3JywgJ3ZrZXJuJ10pO1xuY29uc3Qgc3ZnRmlsdGVycyA9IGZyZWV6ZShbJ2ZlQmxlbmQnLCAnZmVDb2xvck1hdHJpeCcsICdmZUNvbXBvbmVudFRyYW5zZmVyJywgJ2ZlQ29tcG9zaXRlJywgJ2ZlQ29udm9sdmVNYXRyaXgnLCAnZmVEaWZmdXNlTGlnaHRpbmcnLCAnZmVEaXNwbGFjZW1lbnRNYXAnLCAnZmVEaXN0YW50TGlnaHQnLCAnZmVEcm9wU2hhZG93JywgJ2ZlRmxvb2QnLCAnZmVGdW5jQScsICdmZUZ1bmNCJywgJ2ZlRnVuY0cnLCAnZmVGdW5jUicsICdmZUdhdXNzaWFuQmx1cicsICdmZUltYWdlJywgJ2ZlTWVyZ2UnLCAnZmVNZXJnZU5vZGUnLCAnZmVNb3JwaG9sb2d5JywgJ2ZlT2Zmc2V0JywgJ2ZlUG9pbnRMaWdodCcsICdmZVNwZWN1bGFyTGlnaHRpbmcnLCAnZmVTcG90TGlnaHQnLCAnZmVUaWxlJywgJ2ZlVHVyYnVsZW5jZSddKTtcbi8vIExpc3Qgb2YgU1ZHIGVsZW1lbnRzIHRoYXQgYXJlIGRpc2FsbG93ZWQgYnkgZGVmYXVsdC5cbi8vIFdlIHN0aWxsIG5lZWQgdG8ga25vdyB0aGVtIHNvIHRoYXQgd2UgY2FuIGRvIG5hbWVzcGFjZVxuLy8gY2hlY2tzIHByb3Blcmx5IGluIGNhc2Ugb25lIHdhbnRzIHRvIGFkZCB0aGVtIHRvXG4vLyBhbGxvdy1saXN0LlxuY29uc3Qgc3ZnRGlzYWxsb3dlZCA9IGZyZWV6ZShbJ2FuaW1hdGUnLCAnY29sb3ItcHJvZmlsZScsICdjdXJzb3InLCAnZGlzY2FyZCcsICdmb250LWZhY2UnLCAnZm9udC1mYWNlLWZvcm1hdCcsICdmb250LWZhY2UtbmFtZScsICdmb250LWZhY2Utc3JjJywgJ2ZvbnQtZmFjZS11cmknLCAnZm9yZWlnbm9iamVjdCcsICdoYXRjaCcsICdoYXRjaHBhdGgnLCAnbWVzaCcsICdtZXNoZ3JhZGllbnQnLCAnbWVzaHBhdGNoJywgJ21lc2hyb3cnLCAnbWlzc2luZy1nbHlwaCcsICdzY3JpcHQnLCAnc2V0JywgJ3NvbGlkY29sb3InLCAndW5rbm93bicsICd1c2UnXSk7XG5jb25zdCBtYXRoTWwkMSA9IGZyZWV6ZShbJ21hdGgnLCAnbWVuY2xvc2UnLCAnbWVycm9yJywgJ21mZW5jZWQnLCAnbWZyYWMnLCAnbWdseXBoJywgJ21pJywgJ21sYWJlbGVkdHInLCAnbW11bHRpc2NyaXB0cycsICdtbicsICdtbycsICdtb3ZlcicsICdtcGFkZGVkJywgJ21waGFudG9tJywgJ21yb290JywgJ21yb3cnLCAnbXMnLCAnbXNwYWNlJywgJ21zcXJ0JywgJ21zdHlsZScsICdtc3ViJywgJ21zdXAnLCAnbXN1YnN1cCcsICdtdGFibGUnLCAnbXRkJywgJ210ZXh0JywgJ210cicsICdtdW5kZXInLCAnbXVuZGVyb3ZlcicsICdtcHJlc2NyaXB0cyddKTtcbi8vIFNpbWlsYXJseSB0byBTVkcsIHdlIHdhbnQgdG8ga25vdyBhbGwgTWF0aE1MIGVsZW1lbnRzLFxuLy8gZXZlbiB0aG9zZSB0aGF0IHdlIGRpc2FsbG93IGJ5IGRlZmF1bHQuXG5jb25zdCBtYXRoTWxEaXNhbGxvd2VkID0gZnJlZXplKFsnbWFjdGlvbicsICdtYWxpZ25ncm91cCcsICdtYWxpZ25tYXJrJywgJ21sb25nZGl2JywgJ21zY2FycmllcycsICdtc2NhcnJ5JywgJ21zZ3JvdXAnLCAnbXN0YWNrJywgJ21zbGluZScsICdtc3JvdycsICdzZW1hbnRpY3MnLCAnYW5ub3RhdGlvbicsICdhbm5vdGF0aW9uLXhtbCcsICdtcHJlc2NyaXB0cycsICdub25lJ10pO1xuY29uc3QgdGV4dCA9IGZyZWV6ZShbJyN0ZXh0J10pO1xuXG5jb25zdCBodG1sID0gZnJlZXplKFsnYWNjZXB0JywgJ2FjdGlvbicsICdhbGlnbicsICdhbHQnLCAnYXV0b2NhcGl0YWxpemUnLCAnYXV0b2NvbXBsZXRlJywgJ2F1dG9waWN0dXJlaW5waWN0dXJlJywgJ2F1dG9wbGF5JywgJ2JhY2tncm91bmQnLCAnYmdjb2xvcicsICdib3JkZXInLCAnY2FwdHVyZScsICdjZWxscGFkZGluZycsICdjZWxsc3BhY2luZycsICdjaGVja2VkJywgJ2NpdGUnLCAnY2xhc3MnLCAnY2xlYXInLCAnY29sb3InLCAnY29scycsICdjb2xzcGFuJywgJ2NvbnRyb2xzJywgJ2NvbnRyb2xzbGlzdCcsICdjb29yZHMnLCAnY3Jvc3NvcmlnaW4nLCAnZGF0ZXRpbWUnLCAnZGVjb2RpbmcnLCAnZGVmYXVsdCcsICdkaXInLCAnZGlzYWJsZWQnLCAnZGlzYWJsZXBpY3R1cmVpbnBpY3R1cmUnLCAnZGlzYWJsZXJlbW90ZXBsYXliYWNrJywgJ2Rvd25sb2FkJywgJ2RyYWdnYWJsZScsICdlbmN0eXBlJywgJ2VudGVya2V5aGludCcsICdmYWNlJywgJ2ZvcicsICdoZWFkZXJzJywgJ2hlaWdodCcsICdoaWRkZW4nLCAnaGlnaCcsICdocmVmJywgJ2hyZWZsYW5nJywgJ2lkJywgJ2lucHV0bW9kZScsICdpbnRlZ3JpdHknLCAnaXNtYXAnLCAna2luZCcsICdsYWJlbCcsICdsYW5nJywgJ2xpc3QnLCAnbG9hZGluZycsICdsb29wJywgJ2xvdycsICdtYXgnLCAnbWF4bGVuZ3RoJywgJ21lZGlhJywgJ21ldGhvZCcsICdtaW4nLCAnbWlubGVuZ3RoJywgJ211bHRpcGxlJywgJ211dGVkJywgJ25hbWUnLCAnbm9uY2UnLCAnbm9zaGFkZScsICdub3ZhbGlkYXRlJywgJ25vd3JhcCcsICdvcGVuJywgJ29wdGltdW0nLCAncGF0dGVybicsICdwbGFjZWhvbGRlcicsICdwbGF5c2lubGluZScsICdwb3BvdmVyJywgJ3BvcG92ZXJ0YXJnZXQnLCAncG9wb3ZlcnRhcmdldGFjdGlvbicsICdwb3N0ZXInLCAncHJlbG9hZCcsICdwdWJkYXRlJywgJ3JhZGlvZ3JvdXAnLCAncmVhZG9ubHknLCAncmVsJywgJ3JlcXVpcmVkJywgJ3JldicsICdyZXZlcnNlZCcsICdyb2xlJywgJ3Jvd3MnLCAncm93c3BhbicsICdzcGVsbGNoZWNrJywgJ3Njb3BlJywgJ3NlbGVjdGVkJywgJ3NoYXBlJywgJ3NpemUnLCAnc2l6ZXMnLCAnc3BhbicsICdzcmNsYW5nJywgJ3N0YXJ0JywgJ3NyYycsICdzcmNzZXQnLCAnc3RlcCcsICdzdHlsZScsICdzdW1tYXJ5JywgJ3RhYmluZGV4JywgJ3RpdGxlJywgJ3RyYW5zbGF0ZScsICd0eXBlJywgJ3VzZW1hcCcsICd2YWxpZ24nLCAndmFsdWUnLCAnd2lkdGgnLCAnd3JhcCcsICd4bWxucycsICdzbG90J10pO1xuY29uc3Qgc3ZnID0gZnJlZXplKFsnYWNjZW50LWhlaWdodCcsICdhY2N1bXVsYXRlJywgJ2FkZGl0aXZlJywgJ2FsaWdubWVudC1iYXNlbGluZScsICdhbXBsaXR1ZGUnLCAnYXNjZW50JywgJ2F0dHJpYnV0ZW5hbWUnLCAnYXR0cmlidXRldHlwZScsICdhemltdXRoJywgJ2Jhc2VmcmVxdWVuY3knLCAnYmFzZWxpbmUtc2hpZnQnLCAnYmVnaW4nLCAnYmlhcycsICdieScsICdjbGFzcycsICdjbGlwJywgJ2NsaXBwYXRodW5pdHMnLCAnY2xpcC1wYXRoJywgJ2NsaXAtcnVsZScsICdjb2xvcicsICdjb2xvci1pbnRlcnBvbGF0aW9uJywgJ2NvbG9yLWludGVycG9sYXRpb24tZmlsdGVycycsICdjb2xvci1wcm9maWxlJywgJ2NvbG9yLXJlbmRlcmluZycsICdjeCcsICdjeScsICdkJywgJ2R4JywgJ2R5JywgJ2RpZmZ1c2Vjb25zdGFudCcsICdkaXJlY3Rpb24nLCAnZGlzcGxheScsICdkaXZpc29yJywgJ2R1cicsICdlZGdlbW9kZScsICdlbGV2YXRpb24nLCAnZW5kJywgJ2V4cG9uZW50JywgJ2ZpbGwnLCAnZmlsbC1vcGFjaXR5JywgJ2ZpbGwtcnVsZScsICdmaWx0ZXInLCAnZmlsdGVydW5pdHMnLCAnZmxvb2QtY29sb3InLCAnZmxvb2Qtb3BhY2l0eScsICdmb250LWZhbWlseScsICdmb250LXNpemUnLCAnZm9udC1zaXplLWFkanVzdCcsICdmb250LXN0cmV0Y2gnLCAnZm9udC1zdHlsZScsICdmb250LXZhcmlhbnQnLCAnZm9udC13ZWlnaHQnLCAnZngnLCAnZnknLCAnZzEnLCAnZzInLCAnZ2x5cGgtbmFtZScsICdnbHlwaHJlZicsICdncmFkaWVudHVuaXRzJywgJ2dyYWRpZW50dHJhbnNmb3JtJywgJ2hlaWdodCcsICdocmVmJywgJ2lkJywgJ2ltYWdlLXJlbmRlcmluZycsICdpbicsICdpbjInLCAnaW50ZXJjZXB0JywgJ2snLCAnazEnLCAnazInLCAnazMnLCAnazQnLCAna2VybmluZycsICdrZXlwb2ludHMnLCAna2V5c3BsaW5lcycsICdrZXl0aW1lcycsICdsYW5nJywgJ2xlbmd0aGFkanVzdCcsICdsZXR0ZXItc3BhY2luZycsICdrZXJuZWxtYXRyaXgnLCAna2VybmVsdW5pdGxlbmd0aCcsICdsaWdodGluZy1jb2xvcicsICdsb2NhbCcsICdtYXJrZXItZW5kJywgJ21hcmtlci1taWQnLCAnbWFya2VyLXN0YXJ0JywgJ21hcmtlcmhlaWdodCcsICdtYXJrZXJ1bml0cycsICdtYXJrZXJ3aWR0aCcsICdtYXNrY29udGVudHVuaXRzJywgJ21hc2t1bml0cycsICdtYXgnLCAnbWFzaycsICdtZWRpYScsICdtZXRob2QnLCAnbW9kZScsICdtaW4nLCAnbmFtZScsICdudW1vY3RhdmVzJywgJ29mZnNldCcsICdvcGVyYXRvcicsICdvcGFjaXR5JywgJ29yZGVyJywgJ29yaWVudCcsICdvcmllbnRhdGlvbicsICdvcmlnaW4nLCAnb3ZlcmZsb3cnLCAncGFpbnQtb3JkZXInLCAncGF0aCcsICdwYXRobGVuZ3RoJywgJ3BhdHRlcm5jb250ZW50dW5pdHMnLCAncGF0dGVybnRyYW5zZm9ybScsICdwYXR0ZXJudW5pdHMnLCAncG9pbnRzJywgJ3ByZXNlcnZlYWxwaGEnLCAncHJlc2VydmVhc3BlY3RyYXRpbycsICdwcmltaXRpdmV1bml0cycsICdyJywgJ3J4JywgJ3J5JywgJ3JhZGl1cycsICdyZWZ4JywgJ3JlZnknLCAncmVwZWF0Y291bnQnLCAncmVwZWF0ZHVyJywgJ3Jlc3RhcnQnLCAncmVzdWx0JywgJ3JvdGF0ZScsICdzY2FsZScsICdzZWVkJywgJ3NoYXBlLXJlbmRlcmluZycsICdzbG9wZScsICdzcGVjdWxhcmNvbnN0YW50JywgJ3NwZWN1bGFyZXhwb25lbnQnLCAnc3ByZWFkbWV0aG9kJywgJ3N0YXJ0b2Zmc2V0JywgJ3N0ZGRldmlhdGlvbicsICdzdGl0Y2h0aWxlcycsICdzdG9wLWNvbG9yJywgJ3N0b3Atb3BhY2l0eScsICdzdHJva2UtZGFzaGFycmF5JywgJ3N0cm9rZS1kYXNob2Zmc2V0JywgJ3N0cm9rZS1saW5lY2FwJywgJ3N0cm9rZS1saW5lam9pbicsICdzdHJva2UtbWl0ZXJsaW1pdCcsICdzdHJva2Utb3BhY2l0eScsICdzdHJva2UnLCAnc3Ryb2tlLXdpZHRoJywgJ3N0eWxlJywgJ3N1cmZhY2VzY2FsZScsICdzeXN0ZW1sYW5ndWFnZScsICd0YWJpbmRleCcsICd0YWJsZXZhbHVlcycsICd0YXJnZXR4JywgJ3RhcmdldHknLCAndHJhbnNmb3JtJywgJ3RyYW5zZm9ybS1vcmlnaW4nLCAndGV4dC1hbmNob3InLCAndGV4dC1kZWNvcmF0aW9uJywgJ3RleHQtcmVuZGVyaW5nJywgJ3RleHRsZW5ndGgnLCAndHlwZScsICd1MScsICd1MicsICd1bmljb2RlJywgJ3ZhbHVlcycsICd2aWV3Ym94JywgJ3Zpc2liaWxpdHknLCAndmVyc2lvbicsICd2ZXJ0LWFkdi15JywgJ3ZlcnQtb3JpZ2luLXgnLCAndmVydC1vcmlnaW4teScsICd3aWR0aCcsICd3b3JkLXNwYWNpbmcnLCAnd3JhcCcsICd3cml0aW5nLW1vZGUnLCAneGNoYW5uZWxzZWxlY3RvcicsICd5Y2hhbm5lbHNlbGVjdG9yJywgJ3gnLCAneDEnLCAneDInLCAneG1sbnMnLCAneScsICd5MScsICd5MicsICd6JywgJ3pvb21hbmRwYW4nXSk7XG5jb25zdCBtYXRoTWwgPSBmcmVlemUoWydhY2NlbnQnLCAnYWNjZW50dW5kZXInLCAnYWxpZ24nLCAnYmV2ZWxsZWQnLCAnY2xvc2UnLCAnY29sdW1uc2FsaWduJywgJ2NvbHVtbmxpbmVzJywgJ2NvbHVtbnNwYW4nLCAnZGVub21hbGlnbicsICdkZXB0aCcsICdkaXInLCAnZGlzcGxheScsICdkaXNwbGF5c3R5bGUnLCAnZW5jb2RpbmcnLCAnZmVuY2UnLCAnZnJhbWUnLCAnaGVpZ2h0JywgJ2hyZWYnLCAnaWQnLCAnbGFyZ2VvcCcsICdsZW5ndGgnLCAnbGluZXRoaWNrbmVzcycsICdsc3BhY2UnLCAnbHF1b3RlJywgJ21hdGhiYWNrZ3JvdW5kJywgJ21hdGhjb2xvcicsICdtYXRoc2l6ZScsICdtYXRodmFyaWFudCcsICdtYXhzaXplJywgJ21pbnNpemUnLCAnbW92YWJsZWxpbWl0cycsICdub3RhdGlvbicsICdudW1hbGlnbicsICdvcGVuJywgJ3Jvd2FsaWduJywgJ3Jvd2xpbmVzJywgJ3Jvd3NwYWNpbmcnLCAncm93c3BhbicsICdyc3BhY2UnLCAncnF1b3RlJywgJ3NjcmlwdGxldmVsJywgJ3NjcmlwdG1pbnNpemUnLCAnc2NyaXB0c2l6ZW11bHRpcGxpZXInLCAnc2VsZWN0aW9uJywgJ3NlcGFyYXRvcicsICdzZXBhcmF0b3JzJywgJ3N0cmV0Y2h5JywgJ3N1YnNjcmlwdHNoaWZ0JywgJ3N1cHNjcmlwdHNoaWZ0JywgJ3N5bW1ldHJpYycsICd2b2Zmc2V0JywgJ3dpZHRoJywgJ3htbG5zJ10pO1xuY29uc3QgeG1sID0gZnJlZXplKFsneGxpbms6aHJlZicsICd4bWw6aWQnLCAneGxpbms6dGl0bGUnLCAneG1sOnNwYWNlJywgJ3htbG5zOnhsaW5rJ10pO1xuXG4vLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9iZXR0ZXItcmVnZXhcbmNvbnN0IE1VU1RBQ0hFX0VYUFIgPSBzZWFsKC9cXHtcXHtbXFx3XFxXXSp8W1xcd1xcV10qXFx9XFx9L2dtKTsgLy8gU3BlY2lmeSB0ZW1wbGF0ZSBkZXRlY3Rpb24gcmVnZXggZm9yIFNBRkVfRk9SX1RFTVBMQVRFUyBtb2RlXG5jb25zdCBFUkJfRVhQUiA9IHNlYWwoLzwlW1xcd1xcV10qfFtcXHdcXFddKiU+L2dtKTtcbmNvbnN0IFRNUExJVF9FWFBSID0gc2VhbCgvXFwkXFx7W1xcd1xcV10qL2dtKTsgLy8gZXNsaW50LWRpc2FibGUtbGluZSB1bmljb3JuL2JldHRlci1yZWdleFxuY29uc3QgREFUQV9BVFRSID0gc2VhbCgvXmRhdGEtW1xcLVxcdy5cXHUwMEI3LVxcdUZGRkZdKyQvKTsgLy8gZXNsaW50LWRpc2FibGUtbGluZSBuby11c2VsZXNzLWVzY2FwZVxuY29uc3QgQVJJQV9BVFRSID0gc2VhbCgvXmFyaWEtW1xcLVxcd10rJC8pOyAvLyBlc2xpbnQtZGlzYWJsZS1saW5lIG5vLXVzZWxlc3MtZXNjYXBlXG5jb25zdCBJU19BTExPV0VEX1VSSSA9IHNlYWwoL14oPzooPzooPzpmfGh0KXRwcz98bWFpbHRvfHRlbHxjYWxsdG98c21zfGNpZHx4bXBwKTp8W15hLXpdfFthLXorLlxcLV0rKD86W15hLXorLlxcLTpdfCQpKS9pIC8vIGVzbGludC1kaXNhYmxlLWxpbmUgbm8tdXNlbGVzcy1lc2NhcGVcbik7XG5jb25zdCBJU19TQ1JJUFRfT1JfREFUQSA9IHNlYWwoL14oPzpcXHcrc2NyaXB0fGRhdGEpOi9pKTtcbmNvbnN0IEFUVFJfV0hJVEVTUEFDRSA9IHNlYWwoL1tcXHUwMDAwLVxcdTAwMjBcXHUwMEEwXFx1MTY4MFxcdTE4MEVcXHUyMDAwLVxcdTIwMjlcXHUyMDVGXFx1MzAwMF0vZyAvLyBlc2xpbnQtZGlzYWJsZS1saW5lIG5vLWNvbnRyb2wtcmVnZXhcbik7XG5jb25zdCBET0NUWVBFX05BTUUgPSBzZWFsKC9eaHRtbCQvaSk7XG5jb25zdCBDVVNUT01fRUxFTUVOVCA9IHNlYWwoL15bYS16XVsuXFx3XSooLVsuXFx3XSspKyQvaSk7XG5cbnZhciBFWFBSRVNTSU9OUyA9IC8qI19fUFVSRV9fKi9PYmplY3QuZnJlZXplKHtcbiAgX19wcm90b19fOiBudWxsLFxuICBBUklBX0FUVFI6IEFSSUFfQVRUUixcbiAgQVRUUl9XSElURVNQQUNFOiBBVFRSX1dISVRFU1BBQ0UsXG4gIENVU1RPTV9FTEVNRU5UOiBDVVNUT01fRUxFTUVOVCxcbiAgREFUQV9BVFRSOiBEQVRBX0FUVFIsXG4gIERPQ1RZUEVfTkFNRTogRE9DVFlQRV9OQU1FLFxuICBFUkJfRVhQUjogRVJCX0VYUFIsXG4gIElTX0FMTE9XRURfVVJJOiBJU19BTExPV0VEX1VSSSxcbiAgSVNfU0NSSVBUX09SX0RBVEE6IElTX1NDUklQVF9PUl9EQVRBLFxuICBNVVNUQUNIRV9FWFBSOiBNVVNUQUNIRV9FWFBSLFxuICBUTVBMSVRfRVhQUjogVE1QTElUX0VYUFJcbn0pO1xuXG4vKiBlc2xpbnQtZGlzYWJsZSBAdHlwZXNjcmlwdC1lc2xpbnQvaW5kZW50ICovXG4vLyBodHRwczovL2RldmVsb3Blci5tb3ppbGxhLm9yZy9lbi1VUy9kb2NzL1dlYi9BUEkvTm9kZS9ub2RlVHlwZVxuY29uc3QgTk9ERV9UWVBFID0ge1xuICBlbGVtZW50OiAxLFxuICBhdHRyaWJ1dGU6IDIsXG4gIHRleHQ6IDMsXG4gIGNkYXRhU2VjdGlvbjogNCxcbiAgZW50aXR5UmVmZXJlbmNlOiA1LFxuICAvLyBEZXByZWNhdGVkXG4gIGVudGl0eU5vZGU6IDYsXG4gIC8vIERlcHJlY2F0ZWRcbiAgcHJvZ3Jlc3NpbmdJbnN0cnVjdGlvbjogNyxcbiAgY29tbWVudDogOCxcbiAgZG9jdW1lbnQ6IDksXG4gIGRvY3VtZW50VHlwZTogMTAsXG4gIGRvY3VtZW50RnJhZ21lbnQ6IDExLFxuICBub3RhdGlvbjogMTIgLy8gRGVwcmVjYXRlZFxufTtcbmNvbnN0IGdldEdsb2JhbCA9IGZ1bmN0aW9uIGdldEdsb2JhbCgpIHtcbiAgcmV0dXJuIHR5cGVvZiB3aW5kb3cgPT09ICd1bmRlZmluZWQnID8gbnVsbCA6IHdpbmRvdztcbn07XG4vKipcbiAqIENyZWF0ZXMgYSBuby1vcCBwb2xpY3kgZm9yIGludGVybmFsIHVzZSBvbmx5LlxuICogRG9uJ3QgZXhwb3J0IHRoaXMgZnVuY3Rpb24gb3V0c2lkZSB0aGlzIG1vZHVsZSFcbiAqIEBwYXJhbSB0cnVzdGVkVHlwZXMgVGhlIHBvbGljeSBmYWN0b3J5LlxuICogQHBhcmFtIHB1cmlmeUhvc3RFbGVtZW50IFRoZSBTY3JpcHQgZWxlbWVudCB1c2VkIHRvIGxvYWQgRE9NUHVyaWZ5ICh0byBkZXRlcm1pbmUgcG9saWN5IG5hbWUgc3VmZml4KS5cbiAqIEByZXR1cm4gVGhlIHBvbGljeSBjcmVhdGVkIChvciBudWxsLCBpZiBUcnVzdGVkIFR5cGVzXG4gKiBhcmUgbm90IHN1cHBvcnRlZCBvciBjcmVhdGluZyB0aGUgcG9saWN5IGZhaWxlZCkuXG4gKi9cbmNvbnN0IF9jcmVhdGVUcnVzdGVkVHlwZXNQb2xpY3kgPSBmdW5jdGlvbiBfY3JlYXRlVHJ1c3RlZFR5cGVzUG9saWN5KHRydXN0ZWRUeXBlcywgcHVyaWZ5SG9zdEVsZW1lbnQpIHtcbiAgaWYgKHR5cGVvZiB0cnVzdGVkVHlwZXMgIT09ICdvYmplY3QnIHx8IHR5cGVvZiB0cnVzdGVkVHlwZXMuY3JlYXRlUG9saWN5ICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgLy8gQWxsb3cgdGhlIGNhbGxlcnMgdG8gY29udHJvbCB0aGUgdW5pcXVlIHBvbGljeSBuYW1lXG4gIC8vIGJ5IGFkZGluZyBhIGRhdGEtdHQtcG9saWN5LXN1ZmZpeCB0byB0aGUgc2NyaXB0IGVsZW1lbnQgd2l0aCB0aGUgRE9NUHVyaWZ5LlxuICAvLyBQb2xpY3kgY3JlYXRpb24gd2l0aCBkdXBsaWNhdGUgbmFtZXMgdGhyb3dzIGluIFRydXN0ZWQgVHlwZXMuXG4gIGxldCBzdWZmaXggPSBudWxsO1xuICBjb25zdCBBVFRSX05BTUUgPSAnZGF0YS10dC1wb2xpY3ktc3VmZml4JztcbiAgaWYgKHB1cmlmeUhvc3RFbGVtZW50ICYmIHB1cmlmeUhvc3RFbGVtZW50Lmhhc0F0dHJpYnV0ZShBVFRSX05BTUUpKSB7XG4gICAgc3VmZml4ID0gcHVyaWZ5SG9zdEVsZW1lbnQuZ2V0QXR0cmlidXRlKEFUVFJfTkFNRSk7XG4gIH1cbiAgY29uc3QgcG9saWN5TmFtZSA9ICdkb21wdXJpZnknICsgKHN1ZmZpeCA/ICcjJyArIHN1ZmZpeCA6ICcnKTtcbiAgdHJ5IHtcbiAgICByZXR1cm4gdHJ1c3RlZFR5cGVzLmNyZWF0ZVBvbGljeShwb2xpY3lOYW1lLCB7XG4gICAgICBjcmVhdGVIVE1MKGh0bWwpIHtcbiAgICAgICAgcmV0dXJuIGh0bWw7XG4gICAgICB9LFxuICAgICAgY3JlYXRlU2NyaXB0VVJMKHNjcmlwdFVybCkge1xuICAgICAgICByZXR1cm4gc2NyaXB0VXJsO1xuICAgICAgfVxuICAgIH0pO1xuICB9IGNhdGNoIChfKSB7XG4gICAgLy8gUG9saWN5IGNyZWF0aW9uIGZhaWxlZCAobW9zdCBsaWtlbHkgYW5vdGhlciBET01QdXJpZnkgc2NyaXB0IGhhc1xuICAgIC8vIGFscmVhZHkgcnVuKS4gU2tpcCBjcmVhdGluZyB0aGUgcG9saWN5LCBhcyB0aGlzIHdpbGwgb25seSBjYXVzZSBlcnJvcnNcbiAgICAvLyBpZiBUVCBhcmUgZW5mb3JjZWQuXG4gICAgY29uc29sZS53YXJuKCdUcnVzdGVkVHlwZXMgcG9saWN5ICcgKyBwb2xpY3lOYW1lICsgJyBjb3VsZCBub3QgYmUgY3JlYXRlZC4nKTtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufTtcbmNvbnN0IF9jcmVhdGVIb29rc01hcCA9IGZ1bmN0aW9uIF9jcmVhdGVIb29rc01hcCgpIHtcbiAgcmV0dXJuIHtcbiAgICBhZnRlclNhbml0aXplQXR0cmlidXRlczogW10sXG4gICAgYWZ0ZXJTYW5pdGl6ZUVsZW1lbnRzOiBbXSxcbiAgICBhZnRlclNhbml0aXplU2hhZG93RE9NOiBbXSxcbiAgICBiZWZvcmVTYW5pdGl6ZUF0dHJpYnV0ZXM6IFtdLFxuICAgIGJlZm9yZVNhbml0aXplRWxlbWVudHM6IFtdLFxuICAgIGJlZm9yZVNhbml0aXplU2hhZG93RE9NOiBbXSxcbiAgICB1cG9uU2FuaXRpemVBdHRyaWJ1dGU6IFtdLFxuICAgIHVwb25TYW5pdGl6ZUVsZW1lbnQ6IFtdLFxuICAgIHVwb25TYW5pdGl6ZVNoYWRvd05vZGU6IFtdXG4gIH07XG59O1xuZnVuY3Rpb24gY3JlYXRlRE9NUHVyaWZ5KCkge1xuICBsZXQgd2luZG93ID0gYXJndW1lbnRzLmxlbmd0aCA+IDAgJiYgYXJndW1lbnRzWzBdICE9PSB1bmRlZmluZWQgPyBhcmd1bWVudHNbMF0gOiBnZXRHbG9iYWwoKTtcbiAgY29uc3QgRE9NUHVyaWZ5ID0gcm9vdCA9PiBjcmVhdGVET01QdXJpZnkocm9vdCk7XG4gIERPTVB1cmlmeS52ZXJzaW9uID0gJzMuMi41JztcbiAgRE9NUHVyaWZ5LnJlbW92ZWQgPSBbXTtcbiAgaWYgKCF3aW5kb3cgfHwgIXdpbmRvdy5kb2N1bWVudCB8fCB3aW5kb3cuZG9jdW1lbnQubm9kZVR5cGUgIT09IE5PREVfVFlQRS5kb2N1bWVudCB8fCAhd2luZG93LkVsZW1lbnQpIHtcbiAgICAvLyBOb3QgcnVubmluZyBpbiBhIGJyb3dzZXIsIHByb3ZpZGUgYSBmYWN0b3J5IGZ1bmN0aW9uXG4gICAgLy8gc28gdGhhdCB5b3UgY2FuIHBhc3MgeW91ciBvd24gV2luZG93XG4gICAgRE9NUHVyaWZ5LmlzU3VwcG9ydGVkID0gZmFsc2U7XG4gICAgcmV0dXJuIERPTVB1cmlmeTtcbiAgfVxuICBsZXQge1xuICAgIGRvY3VtZW50XG4gIH0gPSB3aW5kb3c7XG4gIGNvbnN0IG9yaWdpbmFsRG9jdW1lbnQgPSBkb2N1bWVudDtcbiAgY29uc3QgY3VycmVudFNjcmlwdCA9IG9yaWdpbmFsRG9jdW1lbnQuY3VycmVudFNjcmlwdDtcbiAgY29uc3Qge1xuICAgIERvY3VtZW50RnJhZ21lbnQsXG4gICAgSFRNTFRlbXBsYXRlRWxlbWVudCxcbiAgICBOb2RlLFxuICAgIEVsZW1lbnQsXG4gICAgTm9kZUZpbHRlcixcbiAgICBOYW1lZE5vZGVNYXAgPSB3aW5kb3cuTmFtZWROb2RlTWFwIHx8IHdpbmRvdy5Nb3pOYW1lZEF0dHJNYXAsXG4gICAgSFRNTEZvcm1FbGVtZW50LFxuICAgIERPTVBhcnNlcixcbiAgICB0cnVzdGVkVHlwZXNcbiAgfSA9IHdpbmRvdztcbiAgY29uc3QgRWxlbWVudFByb3RvdHlwZSA9IEVsZW1lbnQucHJvdG90eXBlO1xuICBjb25zdCBjbG9uZU5vZGUgPSBsb29rdXBHZXR0ZXIoRWxlbWVudFByb3RvdHlwZSwgJ2Nsb25lTm9kZScpO1xuICBjb25zdCByZW1vdmUgPSBsb29rdXBHZXR0ZXIoRWxlbWVudFByb3RvdHlwZSwgJ3JlbW92ZScpO1xuICBjb25zdCBnZXROZXh0U2libGluZyA9IGxvb2t1cEdldHRlcihFbGVtZW50UHJvdG90eXBlLCAnbmV4dFNpYmxpbmcnKTtcbiAgY29uc3QgZ2V0Q2hpbGROb2RlcyA9IGxvb2t1cEdldHRlcihFbGVtZW50UHJvdG90eXBlLCAnY2hpbGROb2RlcycpO1xuICBjb25zdCBnZXRQYXJlbnROb2RlID0gbG9va3VwR2V0dGVyKEVsZW1lbnRQcm90b3R5cGUsICdwYXJlbnROb2RlJyk7XG4gIC8vIEFzIHBlciBpc3N1ZSAjNDcsIHRoZSB3ZWItY29tcG9uZW50cyByZWdpc3RyeSBpcyBpbmhlcml0ZWQgYnkgYVxuICAvLyBuZXcgZG9jdW1lbnQgY3JlYXRlZCB2aWEgY3JlYXRlSFRNTERvY3VtZW50LiBBcyBwZXIgdGhlIHNwZWNcbiAgLy8gKGh0dHA6Ly93M2MuZ2l0aHViLmlvL3dlYmNvbXBvbmVudHMvc3BlYy9jdXN0b20vI2NyZWF0aW5nLWFuZC1wYXNzaW5nLXJlZ2lzdHJpZXMpXG4gIC8vIGEgbmV3IGVtcHR5IHJlZ2lzdHJ5IGlzIHVzZWQgd2hlbiBjcmVhdGluZyBhIHRlbXBsYXRlIGNvbnRlbnRzIG93bmVyXG4gIC8vIGRvY3VtZW50LCBzbyB3ZSB1c2UgdGhhdCBhcyBvdXIgcGFyZW50IGRvY3VtZW50IHRvIGVuc3VyZSBub3RoaW5nXG4gIC8vIGlzIGluaGVyaXRlZC5cbiAgaWYgKHR5cGVvZiBIVE1MVGVtcGxhdGVFbGVtZW50ID09PSAnZnVuY3Rpb24nKSB7XG4gICAgY29uc3QgdGVtcGxhdGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0ZW1wbGF0ZScpO1xuICAgIGlmICh0ZW1wbGF0ZS5jb250ZW50ICYmIHRlbXBsYXRlLmNvbnRlbnQub3duZXJEb2N1bWVudCkge1xuICAgICAgZG9jdW1lbnQgPSB0ZW1wbGF0ZS5jb250ZW50Lm93bmVyRG9jdW1lbnQ7XG4gICAgfVxuICB9XG4gIGxldCB0cnVzdGVkVHlwZXNQb2xpY3k7XG4gIGxldCBlbXB0eUhUTUwgPSAnJztcbiAgY29uc3Qge1xuICAgIGltcGxlbWVudGF0aW9uLFxuICAgIGNyZWF0ZU5vZGVJdGVyYXRvcixcbiAgICBjcmVhdGVEb2N1bWVudEZyYWdtZW50LFxuICAgIGdldEVsZW1lbnRzQnlUYWdOYW1lXG4gIH0gPSBkb2N1bWVudDtcbiAgY29uc3Qge1xuICAgIGltcG9ydE5vZGVcbiAgfSA9IG9yaWdpbmFsRG9jdW1lbnQ7XG4gIGxldCBob29rcyA9IF9jcmVhdGVIb29rc01hcCgpO1xuICAvKipcbiAgICogRXhwb3NlIHdoZXRoZXIgdGhpcyBicm93c2VyIHN1cHBvcnRzIHJ1bm5pbmcgdGhlIGZ1bGwgRE9NUHVyaWZ5LlxuICAgKi9cbiAgRE9NUHVyaWZ5LmlzU3VwcG9ydGVkID0gdHlwZW9mIGVudHJpZXMgPT09ICdmdW5jdGlvbicgJiYgdHlwZW9mIGdldFBhcmVudE5vZGUgPT09ICdmdW5jdGlvbicgJiYgaW1wbGVtZW50YXRpb24gJiYgaW1wbGVtZW50YXRpb24uY3JlYXRlSFRNTERvY3VtZW50ICE9PSB1bmRlZmluZWQ7XG4gIGNvbnN0IHtcbiAgICBNVVNUQUNIRV9FWFBSLFxuICAgIEVSQl9FWFBSLFxuICAgIFRNUExJVF9FWFBSLFxuICAgIERBVEFfQVRUUixcbiAgICBBUklBX0FUVFIsXG4gICAgSVNfU0NSSVBUX09SX0RBVEEsXG4gICAgQVRUUl9XSElURVNQQUNFLFxuICAgIENVU1RPTV9FTEVNRU5UXG4gIH0gPSBFWFBSRVNTSU9OUztcbiAgbGV0IHtcbiAgICBJU19BTExPV0VEX1VSSTogSVNfQUxMT1dFRF9VUkkkMVxuICB9ID0gRVhQUkVTU0lPTlM7XG4gIC8qKlxuICAgKiBXZSBjb25zaWRlciB0aGUgZWxlbWVudHMgYW5kIGF0dHJpYnV0ZXMgYmVsb3cgdG8gYmUgc2FmZS4gSWRlYWxseVxuICAgKiBkb24ndCBhZGQgYW55IG5ldyBvbmVzIGJ1dCBmZWVsIGZyZWUgdG8gcmVtb3ZlIHVud2FudGVkIG9uZXMuXG4gICAqL1xuICAvKiBhbGxvd2VkIGVsZW1lbnQgbmFtZXMgKi9cbiAgbGV0IEFMTE9XRURfVEFHUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfQUxMT1dFRF9UQUdTID0gYWRkVG9TZXQoe30sIFsuLi5odG1sJDEsIC4uLnN2ZyQxLCAuLi5zdmdGaWx0ZXJzLCAuLi5tYXRoTWwkMSwgLi4udGV4dF0pO1xuICAvKiBBbGxvd2VkIGF0dHJpYnV0ZSBuYW1lcyAqL1xuICBsZXQgQUxMT1dFRF9BVFRSID0gbnVsbDtcbiAgY29uc3QgREVGQVVMVF9BTExPV0VEX0FUVFIgPSBhZGRUb1NldCh7fSwgWy4uLmh0bWwsIC4uLnN2ZywgLi4ubWF0aE1sLCAuLi54bWxdKTtcbiAgLypcbiAgICogQ29uZmlndXJlIGhvdyBET01QdXJpZnkgc2hvdWxkIGhhbmRsZSBjdXN0b20gZWxlbWVudHMgYW5kIHRoZWlyIGF0dHJpYnV0ZXMgYXMgd2VsbCBhcyBjdXN0b21pemVkIGJ1aWx0LWluIGVsZW1lbnRzLlxuICAgKiBAcHJvcGVydHkge1JlZ0V4cHxGdW5jdGlvbnxudWxsfSB0YWdOYW1lQ2hlY2sgb25lIG9mIFtudWxsLCByZWdleFBhdHRlcm4sIHByZWRpY2F0ZV0uIERlZmF1bHQ6IGBudWxsYCAoZGlzYWxsb3cgYW55IGN1c3RvbSBlbGVtZW50cylcbiAgICogQHByb3BlcnR5IHtSZWdFeHB8RnVuY3Rpb258bnVsbH0gYXR0cmlidXRlTmFtZUNoZWNrIG9uZSBvZiBbbnVsbCwgcmVnZXhQYXR0ZXJuLCBwcmVkaWNhdGVdLiBEZWZhdWx0OiBgbnVsbGAgKGRpc2FsbG93IGFueSBhdHRyaWJ1dGVzIG5vdCBvbiB0aGUgYWxsb3cgbGlzdClcbiAgICogQHByb3BlcnR5IHtib29sZWFufSBhbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHMgYWxsb3cgY3VzdG9tIGVsZW1lbnRzIGRlcml2ZWQgZnJvbSBidWlsdC1pbnMgaWYgdGhleSBwYXNzIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjay4gRGVmYXVsdDogYGZhbHNlYC5cbiAgICovXG4gIGxldCBDVVNUT01fRUxFTUVOVF9IQU5ETElORyA9IE9iamVjdC5zZWFsKGNyZWF0ZShudWxsLCB7XG4gICAgdGFnTmFtZUNoZWNrOiB7XG4gICAgICB3cml0YWJsZTogdHJ1ZSxcbiAgICAgIGNvbmZpZ3VyYWJsZTogZmFsc2UsXG4gICAgICBlbnVtZXJhYmxlOiB0cnVlLFxuICAgICAgdmFsdWU6IG51bGxcbiAgICB9LFxuICAgIGF0dHJpYnV0ZU5hbWVDaGVjazoge1xuICAgICAgd3JpdGFibGU6IHRydWUsXG4gICAgICBjb25maWd1cmFibGU6IGZhbHNlLFxuICAgICAgZW51bWVyYWJsZTogdHJ1ZSxcbiAgICAgIHZhbHVlOiBudWxsXG4gICAgfSxcbiAgICBhbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHM6IHtcbiAgICAgIHdyaXRhYmxlOiB0cnVlLFxuICAgICAgY29uZmlndXJhYmxlOiBmYWxzZSxcbiAgICAgIGVudW1lcmFibGU6IHRydWUsXG4gICAgICB2YWx1ZTogZmFsc2VcbiAgICB9XG4gIH0pKTtcbiAgLyogRXhwbGljaXRseSBmb3JiaWRkZW4gdGFncyAob3ZlcnJpZGVzIEFMTE9XRURfVEFHUy9BRERfVEFHUykgKi9cbiAgbGV0IEZPUkJJRF9UQUdTID0gbnVsbDtcbiAgLyogRXhwbGljaXRseSBmb3JiaWRkZW4gYXR0cmlidXRlcyAob3ZlcnJpZGVzIEFMTE9XRURfQVRUUi9BRERfQVRUUikgKi9cbiAgbGV0IEZPUkJJRF9BVFRSID0gbnVsbDtcbiAgLyogRGVjaWRlIGlmIEFSSUEgYXR0cmlidXRlcyBhcmUgb2theSAqL1xuICBsZXQgQUxMT1dfQVJJQV9BVFRSID0gdHJ1ZTtcbiAgLyogRGVjaWRlIGlmIGN1c3RvbSBkYXRhIGF0dHJpYnV0ZXMgYXJlIG9rYXkgKi9cbiAgbGV0IEFMTE9XX0RBVEFfQVRUUiA9IHRydWU7XG4gIC8qIERlY2lkZSBpZiB1bmtub3duIHByb3RvY29scyBhcmUgb2theSAqL1xuICBsZXQgQUxMT1dfVU5LTk9XTl9QUk9UT0NPTFMgPSBmYWxzZTtcbiAgLyogRGVjaWRlIGlmIHNlbGYtY2xvc2luZyB0YWdzIGluIGF0dHJpYnV0ZXMgYXJlIGFsbG93ZWQuXG4gICAqIFVzdWFsbHkgcmVtb3ZlZCBkdWUgdG8gYSBtWFNTIGlzc3VlIGluIGpRdWVyeSAzLjAgKi9cbiAgbGV0IEFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiA9IHRydWU7XG4gIC8qIE91dHB1dCBzaG91bGQgYmUgc2FmZSBmb3IgY29tbW9uIHRlbXBsYXRlIGVuZ2luZXMuXG4gICAqIFRoaXMgbWVhbnMsIERPTVB1cmlmeSByZW1vdmVzIGRhdGEgYXR0cmlidXRlcywgbXVzdGFjaGVzIGFuZCBFUkJcbiAgICovXG4gIGxldCBTQUZFX0ZPUl9URU1QTEFURVMgPSBmYWxzZTtcbiAgLyogT3V0cHV0IHNob3VsZCBiZSBzYWZlIGV2ZW4gZm9yIFhNTCB1c2VkIHdpdGhpbiBIVE1MIGFuZCBhbGlrZS5cbiAgICogVGhpcyBtZWFucywgRE9NUHVyaWZ5IHJlbW92ZXMgY29tbWVudHMgd2hlbiBjb250YWluaW5nIHJpc2t5IGNvbnRlbnQuXG4gICAqL1xuICBsZXQgU0FGRV9GT1JfWE1MID0gdHJ1ZTtcbiAgLyogRGVjaWRlIGlmIGRvY3VtZW50IHdpdGggPGh0bWw+Li4uIHNob3VsZCBiZSByZXR1cm5lZCAqL1xuICBsZXQgV0hPTEVfRE9DVU1FTlQgPSBmYWxzZTtcbiAgLyogVHJhY2sgd2hldGhlciBjb25maWcgaXMgYWxyZWFkeSBzZXQgb24gdGhpcyBpbnN0YW5jZSBvZiBET01QdXJpZnkuICovXG4gIGxldCBTRVRfQ09ORklHID0gZmFsc2U7XG4gIC8qIERlY2lkZSBpZiBhbGwgZWxlbWVudHMgKGUuZy4gc3R5bGUsIHNjcmlwdCkgbXVzdCBiZSBjaGlsZHJlbiBvZlxuICAgKiBkb2N1bWVudC5ib2R5LiBCeSBkZWZhdWx0LCBicm93c2VycyBtaWdodCBtb3ZlIHRoZW0gdG8gZG9jdW1lbnQuaGVhZCAqL1xuICBsZXQgRk9SQ0VfQk9EWSA9IGZhbHNlO1xuICAvKiBEZWNpZGUgaWYgYSBET00gYEhUTUxCb2R5RWxlbWVudGAgc2hvdWxkIGJlIHJldHVybmVkLCBpbnN0ZWFkIG9mIGEgaHRtbFxuICAgKiBzdHJpbmcgKG9yIGEgVHJ1c3RlZEhUTUwgb2JqZWN0IGlmIFRydXN0ZWQgVHlwZXMgYXJlIHN1cHBvcnRlZCkuXG4gICAqIElmIGBXSE9MRV9ET0NVTUVOVGAgaXMgZW5hYmxlZCBhIGBIVE1MSHRtbEVsZW1lbnRgIHdpbGwgYmUgcmV0dXJuZWQgaW5zdGVhZFxuICAgKi9cbiAgbGV0IFJFVFVSTl9ET00gPSBmYWxzZTtcbiAgLyogRGVjaWRlIGlmIGEgRE9NIGBEb2N1bWVudEZyYWdtZW50YCBzaG91bGQgYmUgcmV0dXJuZWQsIGluc3RlYWQgb2YgYSBodG1sXG4gICAqIHN0cmluZyAgKG9yIGEgVHJ1c3RlZEhUTUwgb2JqZWN0IGlmIFRydXN0ZWQgVHlwZXMgYXJlIHN1cHBvcnRlZCkgKi9cbiAgbGV0IFJFVFVSTl9ET01fRlJBR01FTlQgPSBmYWxzZTtcbiAgLyogVHJ5IHRvIHJldHVybiBhIFRydXN0ZWQgVHlwZSBvYmplY3QgaW5zdGVhZCBvZiBhIHN0cmluZywgcmV0dXJuIGEgc3RyaW5nIGluXG4gICAqIGNhc2UgVHJ1c3RlZCBUeXBlcyBhcmUgbm90IHN1cHBvcnRlZCAgKi9cbiAgbGV0IFJFVFVSTl9UUlVTVEVEX1RZUEUgPSBmYWxzZTtcbiAgLyogT3V0cHV0IHNob3VsZCBiZSBmcmVlIGZyb20gRE9NIGNsb2JiZXJpbmcgYXR0YWNrcz9cbiAgICogVGhpcyBzYW5pdGl6ZXMgbWFya3VwcyBuYW1lZCB3aXRoIGNvbGxpZGluZywgY2xvYmJlcmFibGUgYnVpbHQtaW4gRE9NIEFQSXMuXG4gICAqL1xuICBsZXQgU0FOSVRJWkVfRE9NID0gdHJ1ZTtcbiAgLyogQWNoaWV2ZSBmdWxsIERPTSBDbG9iYmVyaW5nIHByb3RlY3Rpb24gYnkgaXNvbGF0aW5nIHRoZSBuYW1lc3BhY2Ugb2YgbmFtZWRcbiAgICogcHJvcGVydGllcyBhbmQgSlMgdmFyaWFibGVzLCBtaXRpZ2F0aW5nIGF0dGFja3MgdGhhdCBhYnVzZSB0aGUgSFRNTC9ET00gc3BlYyBydWxlcy5cbiAgICpcbiAgICogSFRNTC9ET00gc3BlYyBydWxlcyB0aGF0IGVuYWJsZSBET00gQ2xvYmJlcmluZzpcbiAgICogICAtIE5hbWVkIEFjY2VzcyBvbiBXaW5kb3cgKMKnNy4zLjMpXG4gICAqICAgLSBET00gVHJlZSBBY2Nlc3NvcnMgKMKnMy4xLjUpXG4gICAqICAgLSBGb3JtIEVsZW1lbnQgUGFyZW50LUNoaWxkIFJlbGF0aW9ucyAowqc0LjEwLjMpXG4gICAqICAgLSBJZnJhbWUgc3JjZG9jIC8gTmVzdGVkIFdpbmRvd1Byb3hpZXMgKMKnNC44LjUpXG4gICAqICAgLSBIVE1MQ29sbGVjdGlvbiAowqc0LjIuMTAuMilcbiAgICpcbiAgICogTmFtZXNwYWNlIGlzb2xhdGlvbiBpcyBpbXBsZW1lbnRlZCBieSBwcmVmaXhpbmcgYGlkYCBhbmQgYG5hbWVgIGF0dHJpYnV0ZXNcbiAgICogd2l0aCBhIGNvbnN0YW50IHN0cmluZywgaS5lLiwgYHVzZXItY29udGVudC1gXG4gICAqL1xuICBsZXQgU0FOSVRJWkVfTkFNRURfUFJPUFMgPSBmYWxzZTtcbiAgY29uc3QgU0FOSVRJWkVfTkFNRURfUFJPUFNfUFJFRklYID0gJ3VzZXItY29udGVudC0nO1xuICAvKiBLZWVwIGVsZW1lbnQgY29udGVudCB3aGVuIHJlbW92aW5nIGVsZW1lbnQ/ICovXG4gIGxldCBLRUVQX0NPTlRFTlQgPSB0cnVlO1xuICAvKiBJZiBhIGBOb2RlYCBpcyBwYXNzZWQgdG8gc2FuaXRpemUoKSwgdGhlbiBwZXJmb3JtcyBzYW5pdGl6YXRpb24gaW4tcGxhY2UgaW5zdGVhZFxuICAgKiBvZiBpbXBvcnRpbmcgaXQgaW50byBhIG5ldyBEb2N1bWVudCBhbmQgcmV0dXJuaW5nIGEgc2FuaXRpemVkIGNvcHkgKi9cbiAgbGV0IElOX1BMQUNFID0gZmFsc2U7XG4gIC8qIEFsbG93IHVzYWdlIG9mIHByb2ZpbGVzIGxpa2UgaHRtbCwgc3ZnIGFuZCBtYXRoTWwgKi9cbiAgbGV0IFVTRV9QUk9GSUxFUyA9IHt9O1xuICAvKiBUYWdzIHRvIGlnbm9yZSBjb250ZW50IG9mIHdoZW4gS0VFUF9DT05URU5UIGlzIHRydWUgKi9cbiAgbGV0IEZPUkJJRF9DT05URU5UUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfRk9SQklEX0NPTlRFTlRTID0gYWRkVG9TZXQoe30sIFsnYW5ub3RhdGlvbi14bWwnLCAnYXVkaW8nLCAnY29sZ3JvdXAnLCAnZGVzYycsICdmb3JlaWdub2JqZWN0JywgJ2hlYWQnLCAnaWZyYW1lJywgJ21hdGgnLCAnbWknLCAnbW4nLCAnbW8nLCAnbXMnLCAnbXRleHQnLCAnbm9lbWJlZCcsICdub2ZyYW1lcycsICdub3NjcmlwdCcsICdwbGFpbnRleHQnLCAnc2NyaXB0JywgJ3N0eWxlJywgJ3N2ZycsICd0ZW1wbGF0ZScsICd0aGVhZCcsICd0aXRsZScsICd2aWRlbycsICd4bXAnXSk7XG4gIC8qIFRhZ3MgdGhhdCBhcmUgc2FmZSBmb3IgZGF0YTogVVJJcyAqL1xuICBsZXQgREFUQV9VUklfVEFHUyA9IG51bGw7XG4gIGNvbnN0IERFRkFVTFRfREFUQV9VUklfVEFHUyA9IGFkZFRvU2V0KHt9LCBbJ2F1ZGlvJywgJ3ZpZGVvJywgJ2ltZycsICdzb3VyY2UnLCAnaW1hZ2UnLCAndHJhY2snXSk7XG4gIC8qIEF0dHJpYnV0ZXMgc2FmZSBmb3IgdmFsdWVzIGxpa2UgXCJqYXZhc2NyaXB0OlwiICovXG4gIGxldCBVUklfU0FGRV9BVFRSSUJVVEVTID0gbnVsbDtcbiAgY29uc3QgREVGQVVMVF9VUklfU0FGRV9BVFRSSUJVVEVTID0gYWRkVG9TZXQoe30sIFsnYWx0JywgJ2NsYXNzJywgJ2ZvcicsICdpZCcsICdsYWJlbCcsICduYW1lJywgJ3BhdHRlcm4nLCAncGxhY2Vob2xkZXInLCAncm9sZScsICdzdW1tYXJ5JywgJ3RpdGxlJywgJ3ZhbHVlJywgJ3N0eWxlJywgJ3htbG5zJ10pO1xuICBjb25zdCBNQVRITUxfTkFNRVNQQUNFID0gJ2h0dHA6Ly93d3cudzMub3JnLzE5OTgvTWF0aC9NYXRoTUwnO1xuICBjb25zdCBTVkdfTkFNRVNQQUNFID0gJ2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJztcbiAgY29uc3QgSFRNTF9OQU1FU1BBQ0UgPSAnaHR0cDovL3d3dy53My5vcmcvMTk5OS94aHRtbCc7XG4gIC8qIERvY3VtZW50IG5hbWVzcGFjZSAqL1xuICBsZXQgTkFNRVNQQUNFID0gSFRNTF9OQU1FU1BBQ0U7XG4gIGxldCBJU19FTVBUWV9JTlBVVCA9IGZhbHNlO1xuICAvKiBBbGxvd2VkIFhIVE1MK1hNTCBuYW1lc3BhY2VzICovXG4gIGxldCBBTExPV0VEX05BTUVTUEFDRVMgPSBudWxsO1xuICBjb25zdCBERUZBVUxUX0FMTE9XRURfTkFNRVNQQUNFUyA9IGFkZFRvU2V0KHt9LCBbTUFUSE1MX05BTUVTUEFDRSwgU1ZHX05BTUVTUEFDRSwgSFRNTF9OQU1FU1BBQ0VdLCBzdHJpbmdUb1N0cmluZyk7XG4gIGxldCBNQVRITUxfVEVYVF9JTlRFR1JBVElPTl9QT0lOVFMgPSBhZGRUb1NldCh7fSwgWydtaScsICdtbycsICdtbicsICdtcycsICdtdGV4dCddKTtcbiAgbGV0IEhUTUxfSU5URUdSQVRJT05fUE9JTlRTID0gYWRkVG9TZXQoe30sIFsnYW5ub3RhdGlvbi14bWwnXSk7XG4gIC8vIENlcnRhaW4gZWxlbWVudHMgYXJlIGFsbG93ZWQgaW4gYm90aCBTVkcgYW5kIEhUTUxcbiAgLy8gbmFtZXNwYWNlLiBXZSBuZWVkIHRvIHNwZWNpZnkgdGhlbSBleHBsaWNpdGx5XG4gIC8vIHNvIHRoYXQgdGhleSBkb24ndCBnZXQgZXJyb25lb3VzbHkgZGVsZXRlZCBmcm9tXG4gIC8vIEhUTUwgbmFtZXNwYWNlLlxuICBjb25zdCBDT01NT05fU1ZHX0FORF9IVE1MX0VMRU1FTlRTID0gYWRkVG9TZXQoe30sIFsndGl0bGUnLCAnc3R5bGUnLCAnZm9udCcsICdhJywgJ3NjcmlwdCddKTtcbiAgLyogUGFyc2luZyBvZiBzdHJpY3QgWEhUTUwgZG9jdW1lbnRzICovXG4gIGxldCBQQVJTRVJfTUVESUFfVFlQRSA9IG51bGw7XG4gIGNvbnN0IFNVUFBPUlRFRF9QQVJTRVJfTUVESUFfVFlQRVMgPSBbJ2FwcGxpY2F0aW9uL3hodG1sK3htbCcsICd0ZXh0L2h0bWwnXTtcbiAgY29uc3QgREVGQVVMVF9QQVJTRVJfTUVESUFfVFlQRSA9ICd0ZXh0L2h0bWwnO1xuICBsZXQgdHJhbnNmb3JtQ2FzZUZ1bmMgPSBudWxsO1xuICAvKiBLZWVwIGEgcmVmZXJlbmNlIHRvIGNvbmZpZyB0byBwYXNzIHRvIGhvb2tzICovXG4gIGxldCBDT05GSUcgPSBudWxsO1xuICAvKiBJZGVhbGx5LCBkbyBub3QgdG91Y2ggYW55dGhpbmcgYmVsb3cgdGhpcyBsaW5lICovXG4gIC8qIF9fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX19fX18gKi9cbiAgY29uc3QgZm9ybUVsZW1lbnQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdmb3JtJyk7XG4gIGNvbnN0IGlzUmVnZXhPckZ1bmN0aW9uID0gZnVuY3Rpb24gaXNSZWdleE9yRnVuY3Rpb24odGVzdFZhbHVlKSB7XG4gICAgcmV0dXJuIHRlc3RWYWx1ZSBpbnN0YW5jZW9mIFJlZ0V4cCB8fCB0ZXN0VmFsdWUgaW5zdGFuY2VvZiBGdW5jdGlvbjtcbiAgfTtcbiAgLyoqXG4gICAqIF9wYXJzZUNvbmZpZ1xuICAgKlxuICAgKiBAcGFyYW0gY2ZnIG9wdGlvbmFsIGNvbmZpZyBsaXRlcmFsXG4gICAqL1xuICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgY29tcGxleGl0eVxuICBjb25zdCBfcGFyc2VDb25maWcgPSBmdW5jdGlvbiBfcGFyc2VDb25maWcoKSB7XG4gICAgbGV0IGNmZyA9IGFyZ3VtZW50cy5sZW5ndGggPiAwICYmIGFyZ3VtZW50c1swXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzBdIDoge307XG4gICAgaWYgKENPTkZJRyAmJiBDT05GSUcgPT09IGNmZykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICAvKiBTaGllbGQgY29uZmlndXJhdGlvbiBvYmplY3QgZnJvbSB0YW1wZXJpbmcgKi9cbiAgICBpZiAoIWNmZyB8fCB0eXBlb2YgY2ZnICE9PSAnb2JqZWN0Jykge1xuICAgICAgY2ZnID0ge307XG4gICAgfVxuICAgIC8qIFNoaWVsZCBjb25maWd1cmF0aW9uIG9iamVjdCBmcm9tIHByb3RvdHlwZSBwb2xsdXRpb24gKi9cbiAgICBjZmcgPSBjbG9uZShjZmcpO1xuICAgIFBBUlNFUl9NRURJQV9UWVBFID1cbiAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItaW5jbHVkZXNcbiAgICBTVVBQT1JURURfUEFSU0VSX01FRElBX1RZUEVTLmluZGV4T2YoY2ZnLlBBUlNFUl9NRURJQV9UWVBFKSA9PT0gLTEgPyBERUZBVUxUX1BBUlNFUl9NRURJQV9UWVBFIDogY2ZnLlBBUlNFUl9NRURJQV9UWVBFO1xuICAgIC8vIEhUTUwgdGFncyBhbmQgYXR0cmlidXRlcyBhcmUgbm90IGNhc2Utc2Vuc2l0aXZlLCBjb252ZXJ0aW5nIHRvIGxvd2VyY2FzZS4gS2VlcGluZyBYSFRNTCBhcyBpcy5cbiAgICB0cmFuc2Zvcm1DYXNlRnVuYyA9IFBBUlNFUl9NRURJQV9UWVBFID09PSAnYXBwbGljYXRpb24veGh0bWwreG1sJyA/IHN0cmluZ1RvU3RyaW5nIDogc3RyaW5nVG9Mb3dlckNhc2U7XG4gICAgLyogU2V0IGNvbmZpZ3VyYXRpb24gcGFyYW1ldGVycyAqL1xuICAgIEFMTE9XRURfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfVEFHUycpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfQUxMT1dFRF9UQUdTO1xuICAgIEFMTE9XRURfQVRUUiA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfQVRUUicpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX0FUVFIsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfQUxMT1dFRF9BVFRSO1xuICAgIEFMTE9XRURfTkFNRVNQQUNFUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FMTE9XRURfTkFNRVNQQUNFUycpID8gYWRkVG9TZXQoe30sIGNmZy5BTExPV0VEX05BTUVTUEFDRVMsIHN0cmluZ1RvU3RyaW5nKSA6IERFRkFVTFRfQUxMT1dFRF9OQU1FU1BBQ0VTO1xuICAgIFVSSV9TQUZFX0FUVFJJQlVURVMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdBRERfVVJJX1NBRkVfQVRUUicpID8gYWRkVG9TZXQoY2xvbmUoREVGQVVMVF9VUklfU0FGRV9BVFRSSUJVVEVTKSwgY2ZnLkFERF9VUklfU0FGRV9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiBERUZBVUxUX1VSSV9TQUZFX0FUVFJJQlVURVM7XG4gICAgREFUQV9VUklfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0FERF9EQVRBX1VSSV9UQUdTJykgPyBhZGRUb1NldChjbG9uZShERUZBVUxUX0RBVEFfVVJJX1RBR1MpLCBjZmcuQUREX0RBVEFfVVJJX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKSA6IERFRkFVTFRfREFUQV9VUklfVEFHUztcbiAgICBGT1JCSURfQ09OVEVOVFMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdGT1JCSURfQ09OVEVOVFMnKSA/IGFkZFRvU2V0KHt9LCBjZmcuRk9SQklEX0NPTlRFTlRTLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiBERUZBVUxUX0ZPUkJJRF9DT05URU5UUztcbiAgICBGT1JCSURfVEFHUyA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0ZPUkJJRF9UQUdTJykgPyBhZGRUb1NldCh7fSwgY2ZnLkZPUkJJRF9UQUdTLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiB7fTtcbiAgICBGT1JCSURfQVRUUiA9IG9iamVjdEhhc093blByb3BlcnR5KGNmZywgJ0ZPUkJJRF9BVFRSJykgPyBhZGRUb1NldCh7fSwgY2ZnLkZPUkJJRF9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYykgOiB7fTtcbiAgICBVU0VfUFJPRklMRVMgPSBvYmplY3RIYXNPd25Qcm9wZXJ0eShjZmcsICdVU0VfUFJPRklMRVMnKSA/IGNmZy5VU0VfUFJPRklMRVMgOiBmYWxzZTtcbiAgICBBTExPV19BUklBX0FUVFIgPSBjZmcuQUxMT1dfQVJJQV9BVFRSICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgQUxMT1dfREFUQV9BVFRSID0gY2ZnLkFMTE9XX0RBVEFfQVRUUiAhPT0gZmFsc2U7IC8vIERlZmF1bHQgdHJ1ZVxuICAgIEFMTE9XX1VOS05PV05fUFJPVE9DT0xTID0gY2ZnLkFMTE9XX1VOS05PV05fUFJPVE9DT0xTIHx8IGZhbHNlOyAvLyBEZWZhdWx0IGZhbHNlXG4gICAgQUxMT1dfU0VMRl9DTE9TRV9JTl9BVFRSID0gY2ZnLkFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiAhPT0gZmFsc2U7IC8vIERlZmF1bHQgdHJ1ZVxuICAgIFNBRkVfRk9SX1RFTVBMQVRFUyA9IGNmZy5TQUZFX0ZPUl9URU1QTEFURVMgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBTQUZFX0ZPUl9YTUwgPSBjZmcuU0FGRV9GT1JfWE1MICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgV0hPTEVfRE9DVU1FTlQgPSBjZmcuV0hPTEVfRE9DVU1FTlQgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fRE9NID0gY2ZnLlJFVFVSTl9ET00gfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fRE9NX0ZSQUdNRU5UID0gY2ZnLlJFVFVSTl9ET01fRlJBR01FTlQgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBSRVRVUk5fVFJVU1RFRF9UWVBFID0gY2ZnLlJFVFVSTl9UUlVTVEVEX1RZUEUgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBGT1JDRV9CT0RZID0gY2ZnLkZPUkNFX0JPRFkgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBTQU5JVElaRV9ET00gPSBjZmcuU0FOSVRJWkVfRE9NICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgU0FOSVRJWkVfTkFNRURfUFJPUFMgPSBjZmcuU0FOSVRJWkVfTkFNRURfUFJPUFMgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBLRUVQX0NPTlRFTlQgPSBjZmcuS0VFUF9DT05URU5UICE9PSBmYWxzZTsgLy8gRGVmYXVsdCB0cnVlXG4gICAgSU5fUExBQ0UgPSBjZmcuSU5fUExBQ0UgfHwgZmFsc2U7IC8vIERlZmF1bHQgZmFsc2VcbiAgICBJU19BTExPV0VEX1VSSSQxID0gY2ZnLkFMTE9XRURfVVJJX1JFR0VYUCB8fCBJU19BTExPV0VEX1VSSTtcbiAgICBOQU1FU1BBQ0UgPSBjZmcuTkFNRVNQQUNFIHx8IEhUTUxfTkFNRVNQQUNFO1xuICAgIE1BVEhNTF9URVhUX0lOVEVHUkFUSU9OX1BPSU5UUyA9IGNmZy5NQVRITUxfVEVYVF9JTlRFR1JBVElPTl9QT0lOVFMgfHwgTUFUSE1MX1RFWFRfSU5URUdSQVRJT05fUE9JTlRTO1xuICAgIEhUTUxfSU5URUdSQVRJT05fUE9JTlRTID0gY2ZnLkhUTUxfSU5URUdSQVRJT05fUE9JTlRTIHx8IEhUTUxfSU5URUdSQVRJT05fUE9JTlRTO1xuICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HID0gY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HIHx8IHt9O1xuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgaXNSZWdleE9yRnVuY3Rpb24oY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjaykpIHtcbiAgICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayA9IGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2s7XG4gICAgfVxuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgaXNSZWdleE9yRnVuY3Rpb24oY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjaykpIHtcbiAgICAgIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayA9IGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy5hdHRyaWJ1dGVOYW1lQ2hlY2s7XG4gICAgfVxuICAgIGlmIChjZmcuQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcgJiYgdHlwZW9mIGNmZy5DVVNUT01fRUxFTUVOVF9IQU5ETElORy5hbGxvd0N1c3RvbWl6ZWRCdWlsdEluRWxlbWVudHMgPT09ICdib29sZWFuJykge1xuICAgICAgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYWxsb3dDdXN0b21pemVkQnVpbHRJbkVsZW1lbnRzID0gY2ZnLkNVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmFsbG93Q3VzdG9taXplZEJ1aWx0SW5FbGVtZW50cztcbiAgICB9XG4gICAgaWYgKFNBRkVfRk9SX1RFTVBMQVRFUykge1xuICAgICAgQUxMT1dfREFUQV9BVFRSID0gZmFsc2U7XG4gICAgfVxuICAgIGlmIChSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICBSRVRVUk5fRE9NID0gdHJ1ZTtcbiAgICB9XG4gICAgLyogUGFyc2UgcHJvZmlsZSBpbmZvICovXG4gICAgaWYgKFVTRV9QUk9GSUxFUykge1xuICAgICAgQUxMT1dFRF9UQUdTID0gYWRkVG9TZXQoe30sIHRleHQpO1xuICAgICAgQUxMT1dFRF9BVFRSID0gW107XG4gICAgICBpZiAoVVNFX1BST0ZJTEVTLmh0bWwgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBodG1sJDEpO1xuICAgICAgICBhZGRUb1NldChBTExPV0VEX0FUVFIsIGh0bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5zdmcgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBzdmckMSk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgc3ZnKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5zdmdGaWx0ZXJzID09PSB0cnVlKSB7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfVEFHUywgc3ZnRmlsdGVycyk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgc3ZnKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgICAgaWYgKFVTRV9QUk9GSUxFUy5tYXRoTWwgPT09IHRydWUpIHtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBtYXRoTWwkMSk7XG4gICAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgbWF0aE1sKTtcbiAgICAgICAgYWRkVG9TZXQoQUxMT1dFRF9BVFRSLCB4bWwpO1xuICAgICAgfVxuICAgIH1cbiAgICAvKiBNZXJnZSBjb25maWd1cmF0aW9uIHBhcmFtZXRlcnMgKi9cbiAgICBpZiAoY2ZnLkFERF9UQUdTKSB7XG4gICAgICBpZiAoQUxMT1dFRF9UQUdTID09PSBERUZBVUxUX0FMTE9XRURfVEFHUykge1xuICAgICAgICBBTExPV0VEX1RBR1MgPSBjbG9uZShBTExPV0VEX1RBR1MpO1xuICAgICAgfVxuICAgICAgYWRkVG9TZXQoQUxMT1dFRF9UQUdTLCBjZmcuQUREX1RBR1MsIHRyYW5zZm9ybUNhc2VGdW5jKTtcbiAgICB9XG4gICAgaWYgKGNmZy5BRERfQVRUUikge1xuICAgICAgaWYgKEFMTE9XRURfQVRUUiA9PT0gREVGQVVMVF9BTExPV0VEX0FUVFIpIHtcbiAgICAgICAgQUxMT1dFRF9BVFRSID0gY2xvbmUoQUxMT1dFRF9BVFRSKTtcbiAgICAgIH1cbiAgICAgIGFkZFRvU2V0KEFMTE9XRURfQVRUUiwgY2ZnLkFERF9BVFRSLCB0cmFuc2Zvcm1DYXNlRnVuYyk7XG4gICAgfVxuICAgIGlmIChjZmcuQUREX1VSSV9TQUZFX0FUVFIpIHtcbiAgICAgIGFkZFRvU2V0KFVSSV9TQUZFX0FUVFJJQlVURVMsIGNmZy5BRERfVVJJX1NBRkVfQVRUUiwgdHJhbnNmb3JtQ2FzZUZ1bmMpO1xuICAgIH1cbiAgICBpZiAoY2ZnLkZPUkJJRF9DT05URU5UUykge1xuICAgICAgaWYgKEZPUkJJRF9DT05URU5UUyA9PT0gREVGQVVMVF9GT1JCSURfQ09OVEVOVFMpIHtcbiAgICAgICAgRk9SQklEX0NPTlRFTlRTID0gY2xvbmUoRk9SQklEX0NPTlRFTlRTKTtcbiAgICAgIH1cbiAgICAgIGFkZFRvU2V0KEZPUkJJRF9DT05URU5UUywgY2ZnLkZPUkJJRF9DT05URU5UUywgdHJhbnNmb3JtQ2FzZUZ1bmMpO1xuICAgIH1cbiAgICAvKiBBZGQgI3RleHQgaW4gY2FzZSBLRUVQX0NPTlRFTlQgaXMgc2V0IHRvIHRydWUgKi9cbiAgICBpZiAoS0VFUF9DT05URU5UKSB7XG4gICAgICBBTExPV0VEX1RBR1NbJyN0ZXh0J10gPSB0cnVlO1xuICAgIH1cbiAgICAvKiBBZGQgaHRtbCwgaGVhZCBhbmQgYm9keSB0byBBTExPV0VEX1RBR1MgaW4gY2FzZSBXSE9MRV9ET0NVTUVOVCBpcyB0cnVlICovXG4gICAgaWYgKFdIT0xFX0RPQ1VNRU5UKSB7XG4gICAgICBhZGRUb1NldChBTExPV0VEX1RBR1MsIFsnaHRtbCcsICdoZWFkJywgJ2JvZHknXSk7XG4gICAgfVxuICAgIC8qIEFkZCB0Ym9keSB0byBBTExPV0VEX1RBR1MgaW4gY2FzZSB0YWJsZXMgYXJlIHBlcm1pdHRlZCwgc2VlICMyODYsICMzNjUgKi9cbiAgICBpZiAoQUxMT1dFRF9UQUdTLnRhYmxlKSB7XG4gICAgICBhZGRUb1NldChBTExPV0VEX1RBR1MsIFsndGJvZHknXSk7XG4gICAgICBkZWxldGUgRk9SQklEX1RBR1MudGJvZHk7XG4gICAgfVxuICAgIGlmIChjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1kpIHtcbiAgICAgIGlmICh0eXBlb2YgY2ZnLlRSVVNURURfVFlQRVNfUE9MSUNZLmNyZWF0ZUhUTUwgIT09ICdmdW5jdGlvbicpIHtcbiAgICAgICAgdGhyb3cgdHlwZUVycm9yQ3JlYXRlKCdUUlVTVEVEX1RZUEVTX1BPTElDWSBjb25maWd1cmF0aW9uIG9wdGlvbiBtdXN0IHByb3ZpZGUgYSBcImNyZWF0ZUhUTUxcIiBob29rLicpO1xuICAgICAgfVxuICAgICAgaWYgKHR5cGVvZiBjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1kuY3JlYXRlU2NyaXB0VVJMICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgICAgIHRocm93IHR5cGVFcnJvckNyZWF0ZSgnVFJVU1RFRF9UWVBFU19QT0xJQ1kgY29uZmlndXJhdGlvbiBvcHRpb24gbXVzdCBwcm92aWRlIGEgXCJjcmVhdGVTY3JpcHRVUkxcIiBob29rLicpO1xuICAgICAgfVxuICAgICAgLy8gT3ZlcndyaXRlIGV4aXN0aW5nIFRydXN0ZWRUeXBlcyBwb2xpY3kuXG4gICAgICB0cnVzdGVkVHlwZXNQb2xpY3kgPSBjZmcuVFJVU1RFRF9UWVBFU19QT0xJQ1k7XG4gICAgICAvLyBTaWduIGxvY2FsIHZhcmlhYmxlcyByZXF1aXJlZCBieSBgc2FuaXRpemVgLlxuICAgICAgZW1wdHlIVE1MID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwoJycpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBVbmluaXRpYWxpemVkIHBvbGljeSwgYXR0ZW1wdCB0byBpbml0aWFsaXplIHRoZSBpbnRlcm5hbCBkb21wdXJpZnkgcG9saWN5LlxuICAgICAgaWYgKHRydXN0ZWRUeXBlc1BvbGljeSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICAgIHRydXN0ZWRUeXBlc1BvbGljeSA9IF9jcmVhdGVUcnVzdGVkVHlwZXNQb2xpY3kodHJ1c3RlZFR5cGVzLCBjdXJyZW50U2NyaXB0KTtcbiAgICAgIH1cbiAgICAgIC8vIElmIGNyZWF0aW5nIHRoZSBpbnRlcm5hbCBwb2xpY3kgc3VjY2VlZGVkIHNpZ24gaW50ZXJuYWwgdmFyaWFibGVzLlxuICAgICAgaWYgKHRydXN0ZWRUeXBlc1BvbGljeSAhPT0gbnVsbCAmJiB0eXBlb2YgZW1wdHlIVE1MID09PSAnc3RyaW5nJykge1xuICAgICAgICBlbXB0eUhUTUwgPSB0cnVzdGVkVHlwZXNQb2xpY3kuY3JlYXRlSFRNTCgnJyk7XG4gICAgICB9XG4gICAgfVxuICAgIC8vIFByZXZlbnQgZnVydGhlciBtYW5pcHVsYXRpb24gb2YgY29uZmlndXJhdGlvbi5cbiAgICAvLyBOb3QgYXZhaWxhYmxlIGluIElFOCwgU2FmYXJpIDUsIGV0Yy5cbiAgICBpZiAoZnJlZXplKSB7XG4gICAgICBmcmVlemUoY2ZnKTtcbiAgICB9XG4gICAgQ09ORklHID0gY2ZnO1xuICB9O1xuICAvKiBLZWVwIHRyYWNrIG9mIGFsbCBwb3NzaWJsZSBTVkcgYW5kIE1hdGhNTCB0YWdzXG4gICAqIHNvIHRoYXQgd2UgY2FuIHBlcmZvcm0gdGhlIG5hbWVzcGFjZSBjaGVja3NcbiAgICogY29ycmVjdGx5LiAqL1xuICBjb25zdCBBTExfU1ZHX1RBR1MgPSBhZGRUb1NldCh7fSwgWy4uLnN2ZyQxLCAuLi5zdmdGaWx0ZXJzLCAuLi5zdmdEaXNhbGxvd2VkXSk7XG4gIGNvbnN0IEFMTF9NQVRITUxfVEFHUyA9IGFkZFRvU2V0KHt9LCBbLi4ubWF0aE1sJDEsIC4uLm1hdGhNbERpc2FsbG93ZWRdKTtcbiAgLyoqXG4gICAqIEBwYXJhbSBlbGVtZW50IGEgRE9NIGVsZW1lbnQgd2hvc2UgbmFtZXNwYWNlIGlzIGJlaW5nIGNoZWNrZWRcbiAgICogQHJldHVybnMgUmV0dXJuIGZhbHNlIGlmIHRoZSBlbGVtZW50IGhhcyBhXG4gICAqICBuYW1lc3BhY2UgdGhhdCBhIHNwZWMtY29tcGxpYW50IHBhcnNlciB3b3VsZCBuZXZlclxuICAgKiAgcmV0dXJuLiBSZXR1cm4gdHJ1ZSBvdGhlcndpc2UuXG4gICAqL1xuICBjb25zdCBfY2hlY2tWYWxpZE5hbWVzcGFjZSA9IGZ1bmN0aW9uIF9jaGVja1ZhbGlkTmFtZXNwYWNlKGVsZW1lbnQpIHtcbiAgICBsZXQgcGFyZW50ID0gZ2V0UGFyZW50Tm9kZShlbGVtZW50KTtcbiAgICAvLyBJbiBKU0RPTSwgaWYgd2UncmUgaW5zaWRlIHNoYWRvdyBET00sIHRoZW4gcGFyZW50Tm9kZVxuICAgIC8vIGNhbiBiZSBudWxsLiBXZSBqdXN0IHNpbXVsYXRlIHBhcmVudCBpbiB0aGlzIGNhc2UuXG4gICAgaWYgKCFwYXJlbnQgfHwgIXBhcmVudC50YWdOYW1lKSB7XG4gICAgICBwYXJlbnQgPSB7XG4gICAgICAgIG5hbWVzcGFjZVVSSTogTkFNRVNQQUNFLFxuICAgICAgICB0YWdOYW1lOiAndGVtcGxhdGUnXG4gICAgICB9O1xuICAgIH1cbiAgICBjb25zdCB0YWdOYW1lID0gc3RyaW5nVG9Mb3dlckNhc2UoZWxlbWVudC50YWdOYW1lKTtcbiAgICBjb25zdCBwYXJlbnRUYWdOYW1lID0gc3RyaW5nVG9Mb3dlckNhc2UocGFyZW50LnRhZ05hbWUpO1xuICAgIGlmICghQUxMT1dFRF9OQU1FU1BBQ0VTW2VsZW1lbnQubmFtZXNwYWNlVVJJXSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBpZiAoZWxlbWVudC5uYW1lc3BhY2VVUkkgPT09IFNWR19OQU1FU1BBQ0UpIHtcbiAgICAgIC8vIFRoZSBvbmx5IHdheSB0byBzd2l0Y2ggZnJvbSBIVE1MIG5hbWVzcGFjZSB0byBTVkdcbiAgICAgIC8vIGlzIHZpYSA8c3ZnPi4gSWYgaXQgaGFwcGVucyB2aWEgYW55IG90aGVyIHRhZywgdGhlblxuICAgICAgLy8gaXQgc2hvdWxkIGJlIGtpbGxlZC5cbiAgICAgIGlmIChwYXJlbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ3N2Zyc7XG4gICAgICB9XG4gICAgICAvLyBUaGUgb25seSB3YXkgdG8gc3dpdGNoIGZyb20gTWF0aE1MIHRvIFNWRyBpcyB2aWFgXG4gICAgICAvLyBzdmcgaWYgcGFyZW50IGlzIGVpdGhlciA8YW5ub3RhdGlvbi14bWw+IG9yIE1hdGhNTFxuICAgICAgLy8gdGV4dCBpbnRlZ3JhdGlvbiBwb2ludHMuXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gTUFUSE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ3N2ZycgJiYgKHBhcmVudFRhZ05hbWUgPT09ICdhbm5vdGF0aW9uLXhtbCcgfHwgTUFUSE1MX1RFWFRfSU5URUdSQVRJT05fUE9JTlRTW3BhcmVudFRhZ05hbWVdKTtcbiAgICAgIH1cbiAgICAgIC8vIFdlIG9ubHkgYWxsb3cgZWxlbWVudHMgdGhhdCBhcmUgZGVmaW5lZCBpbiBTVkdcbiAgICAgIC8vIHNwZWMuIEFsbCBvdGhlcnMgYXJlIGRpc2FsbG93ZWQgaW4gU1ZHIG5hbWVzcGFjZS5cbiAgICAgIHJldHVybiBCb29sZWFuKEFMTF9TVkdfVEFHU1t0YWdOYW1lXSk7XG4gICAgfVxuICAgIGlmIChlbGVtZW50Lm5hbWVzcGFjZVVSSSA9PT0gTUFUSE1MX05BTUVTUEFDRSkge1xuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIEhUTUwgbmFtZXNwYWNlIHRvIE1hdGhNTFxuICAgICAgLy8gaXMgdmlhIDxtYXRoPi4gSWYgaXQgaGFwcGVucyB2aWEgYW55IG90aGVyIHRhZywgdGhlblxuICAgICAgLy8gaXQgc2hvdWxkIGJlIGtpbGxlZC5cbiAgICAgIGlmIChwYXJlbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ21hdGgnO1xuICAgICAgfVxuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIFNWRyB0byBNYXRoTUwgaXMgdmlhXG4gICAgICAvLyA8bWF0aD4gYW5kIEhUTUwgaW50ZWdyYXRpb24gcG9pbnRzXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gU1ZHX05BTUVTUEFDRSkge1xuICAgICAgICByZXR1cm4gdGFnTmFtZSA9PT0gJ21hdGgnICYmIEhUTUxfSU5URUdSQVRJT05fUE9JTlRTW3BhcmVudFRhZ05hbWVdO1xuICAgICAgfVxuICAgICAgLy8gV2Ugb25seSBhbGxvdyBlbGVtZW50cyB0aGF0IGFyZSBkZWZpbmVkIGluIE1hdGhNTFxuICAgICAgLy8gc3BlYy4gQWxsIG90aGVycyBhcmUgZGlzYWxsb3dlZCBpbiBNYXRoTUwgbmFtZXNwYWNlLlxuICAgICAgcmV0dXJuIEJvb2xlYW4oQUxMX01BVEhNTF9UQUdTW3RhZ05hbWVdKTtcbiAgICB9XG4gICAgaWYgKGVsZW1lbnQubmFtZXNwYWNlVVJJID09PSBIVE1MX05BTUVTUEFDRSkge1xuICAgICAgLy8gVGhlIG9ubHkgd2F5IHRvIHN3aXRjaCBmcm9tIFNWRyB0byBIVE1MIGlzIHZpYVxuICAgICAgLy8gSFRNTCBpbnRlZ3JhdGlvbiBwb2ludHMsIGFuZCBmcm9tIE1hdGhNTCB0byBIVE1MXG4gICAgICAvLyBpcyB2aWEgTWF0aE1MIHRleHQgaW50ZWdyYXRpb24gcG9pbnRzXG4gICAgICBpZiAocGFyZW50Lm5hbWVzcGFjZVVSSSA9PT0gU1ZHX05BTUVTUEFDRSAmJiAhSFRNTF9JTlRFR1JBVElPTl9QT0lOVFNbcGFyZW50VGFnTmFtZV0pIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgaWYgKHBhcmVudC5uYW1lc3BhY2VVUkkgPT09IE1BVEhNTF9OQU1FU1BBQ0UgJiYgIU1BVEhNTF9URVhUX0lOVEVHUkFUSU9OX1BPSU5UU1twYXJlbnRUYWdOYW1lXSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICAvLyBXZSBkaXNhbGxvdyB0YWdzIHRoYXQgYXJlIHNwZWNpZmljIGZvciBNYXRoTUxcbiAgICAgIC8vIG9yIFNWRyBhbmQgc2hvdWxkIG5ldmVyIGFwcGVhciBpbiBIVE1MIG5hbWVzcGFjZVxuICAgICAgcmV0dXJuICFBTExfTUFUSE1MX1RBR1NbdGFnTmFtZV0gJiYgKENPTU1PTl9TVkdfQU5EX0hUTUxfRUxFTUVOVFNbdGFnTmFtZV0gfHwgIUFMTF9TVkdfVEFHU1t0YWdOYW1lXSk7XG4gICAgfVxuICAgIC8vIEZvciBYSFRNTCBhbmQgWE1MIGRvY3VtZW50cyB0aGF0IHN1cHBvcnQgY3VzdG9tIG5hbWVzcGFjZXNcbiAgICBpZiAoUEFSU0VSX01FRElBX1RZUEUgPT09ICdhcHBsaWNhdGlvbi94aHRtbCt4bWwnICYmIEFMTE9XRURfTkFNRVNQQUNFU1tlbGVtZW50Lm5hbWVzcGFjZVVSSV0pIHtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvLyBUaGUgY29kZSBzaG91bGQgbmV2ZXIgcmVhY2ggdGhpcyBwbGFjZSAodGhpcyBtZWFuc1xuICAgIC8vIHRoYXQgdGhlIGVsZW1lbnQgc29tZWhvdyBnb3QgbmFtZXNwYWNlIHRoYXQgaXMgbm90XG4gICAgLy8gSFRNTCwgU1ZHLCBNYXRoTUwgb3IgYWxsb3dlZCB2aWEgQUxMT1dFRF9OQU1FU1BBQ0VTKS5cbiAgICAvLyBSZXR1cm4gZmFsc2UganVzdCBpbiBjYXNlLlxuICAgIHJldHVybiBmYWxzZTtcbiAgfTtcbiAgLyoqXG4gICAqIF9mb3JjZVJlbW92ZVxuICAgKlxuICAgKiBAcGFyYW0gbm9kZSBhIERPTSBub2RlXG4gICAqL1xuICBjb25zdCBfZm9yY2VSZW1vdmUgPSBmdW5jdGlvbiBfZm9yY2VSZW1vdmUobm9kZSkge1xuICAgIGFycmF5UHVzaChET01QdXJpZnkucmVtb3ZlZCwge1xuICAgICAgZWxlbWVudDogbm9kZVxuICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItZG9tLW5vZGUtcmVtb3ZlXG4gICAgICBnZXRQYXJlbnROb2RlKG5vZGUpLnJlbW92ZUNoaWxkKG5vZGUpO1xuICAgIH0gY2F0Y2ggKF8pIHtcbiAgICAgIHJlbW92ZShub2RlKTtcbiAgICB9XG4gIH07XG4gIC8qKlxuICAgKiBfcmVtb3ZlQXR0cmlidXRlXG4gICAqXG4gICAqIEBwYXJhbSBuYW1lIGFuIEF0dHJpYnV0ZSBuYW1lXG4gICAqIEBwYXJhbSBlbGVtZW50IGEgRE9NIG5vZGVcbiAgICovXG4gIGNvbnN0IF9yZW1vdmVBdHRyaWJ1dGUgPSBmdW5jdGlvbiBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGVsZW1lbnQpIHtcbiAgICB0cnkge1xuICAgICAgYXJyYXlQdXNoKERPTVB1cmlmeS5yZW1vdmVkLCB7XG4gICAgICAgIGF0dHJpYnV0ZTogZWxlbWVudC5nZXRBdHRyaWJ1dGVOb2RlKG5hbWUpLFxuICAgICAgICBmcm9tOiBlbGVtZW50XG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChfKSB7XG4gICAgICBhcnJheVB1c2goRE9NUHVyaWZ5LnJlbW92ZWQsIHtcbiAgICAgICAgYXR0cmlidXRlOiBudWxsLFxuICAgICAgICBmcm9tOiBlbGVtZW50XG4gICAgICB9KTtcbiAgICB9XG4gICAgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUobmFtZSk7XG4gICAgLy8gV2Ugdm9pZCBhdHRyaWJ1dGUgdmFsdWVzIGZvciB1bnJlbW92YWJsZSBcImlzXCIgYXR0cmlidXRlc1xuICAgIGlmIChuYW1lID09PSAnaXMnKSB7XG4gICAgICBpZiAoUkVUVVJOX0RPTSB8fCBSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgX2ZvcmNlUmVtb3ZlKGVsZW1lbnQpO1xuICAgICAgICB9IGNhdGNoIChfKSB7fVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICBlbGVtZW50LnNldEF0dHJpYnV0ZShuYW1lLCAnJyk7XG4gICAgICAgIH0gY2F0Y2ggKF8pIHt9XG4gICAgICB9XG4gICAgfVxuICB9O1xuICAvKipcbiAgICogX2luaXREb2N1bWVudFxuICAgKlxuICAgKiBAcGFyYW0gZGlydHkgLSBhIHN0cmluZyBvZiBkaXJ0eSBtYXJrdXBcbiAgICogQHJldHVybiBhIERPTSwgZmlsbGVkIHdpdGggdGhlIGRpcnR5IG1hcmt1cFxuICAgKi9cbiAgY29uc3QgX2luaXREb2N1bWVudCA9IGZ1bmN0aW9uIF9pbml0RG9jdW1lbnQoZGlydHkpIHtcbiAgICAvKiBDcmVhdGUgYSBIVE1MIGRvY3VtZW50ICovXG4gICAgbGV0IGRvYyA9IG51bGw7XG4gICAgbGV0IGxlYWRpbmdXaGl0ZXNwYWNlID0gbnVsbDtcbiAgICBpZiAoRk9SQ0VfQk9EWSkge1xuICAgICAgZGlydHkgPSAnPHJlbW92ZT48L3JlbW92ZT4nICsgZGlydHk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIElmIEZPUkNFX0JPRFkgaXNuJ3QgdXNlZCwgbGVhZGluZyB3aGl0ZXNwYWNlIG5lZWRzIHRvIGJlIHByZXNlcnZlZCBtYW51YWxseSAqL1xuICAgICAgY29uc3QgbWF0Y2hlcyA9IHN0cmluZ01hdGNoKGRpcnR5LCAvXltcXHJcXG5cXHQgXSsvKTtcbiAgICAgIGxlYWRpbmdXaGl0ZXNwYWNlID0gbWF0Y2hlcyAmJiBtYXRjaGVzWzBdO1xuICAgIH1cbiAgICBpZiAoUEFSU0VSX01FRElBX1RZUEUgPT09ICdhcHBsaWNhdGlvbi94aHRtbCt4bWwnICYmIE5BTUVTUEFDRSA9PT0gSFRNTF9OQU1FU1BBQ0UpIHtcbiAgICAgIC8vIFJvb3Qgb2YgWEhUTUwgZG9jIG11c3QgY29udGFpbiB4bWxucyBkZWNsYXJhdGlvbiAoc2VlIGh0dHBzOi8vd3d3LnczLm9yZy9UUi94aHRtbDEvbm9ybWF0aXZlLmh0bWwjc3RyaWN0KVxuICAgICAgZGlydHkgPSAnPGh0bWwgeG1sbnM9XCJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sXCI+PGhlYWQ+PC9oZWFkPjxib2R5PicgKyBkaXJ0eSArICc8L2JvZHk+PC9odG1sPic7XG4gICAgfVxuICAgIGNvbnN0IGRpcnR5UGF5bG9hZCA9IHRydXN0ZWRUeXBlc1BvbGljeSA/IHRydXN0ZWRUeXBlc1BvbGljeS5jcmVhdGVIVE1MKGRpcnR5KSA6IGRpcnR5O1xuICAgIC8qXG4gICAgICogVXNlIHRoZSBET01QYXJzZXIgQVBJIGJ5IGRlZmF1bHQsIGZhbGxiYWNrIGxhdGVyIGlmIG5lZWRzIGJlXG4gICAgICogRE9NUGFyc2VyIG5vdCB3b3JrIGZvciBzdmcgd2hlbiBoYXMgbXVsdGlwbGUgcm9vdCBlbGVtZW50LlxuICAgICAqL1xuICAgIGlmIChOQU1FU1BBQ0UgPT09IEhUTUxfTkFNRVNQQUNFKSB7XG4gICAgICB0cnkge1xuICAgICAgICBkb2MgPSBuZXcgRE9NUGFyc2VyKCkucGFyc2VGcm9tU3RyaW5nKGRpcnR5UGF5bG9hZCwgUEFSU0VSX01FRElBX1RZUEUpO1xuICAgICAgfSBjYXRjaCAoXykge31cbiAgICB9XG4gICAgLyogVXNlIGNyZWF0ZUhUTUxEb2N1bWVudCBpbiBjYXNlIERPTVBhcnNlciBpcyBub3QgYXZhaWxhYmxlICovXG4gICAgaWYgKCFkb2MgfHwgIWRvYy5kb2N1bWVudEVsZW1lbnQpIHtcbiAgICAgIGRvYyA9IGltcGxlbWVudGF0aW9uLmNyZWF0ZURvY3VtZW50KE5BTUVTUEFDRSwgJ3RlbXBsYXRlJywgbnVsbCk7XG4gICAgICB0cnkge1xuICAgICAgICBkb2MuZG9jdW1lbnRFbGVtZW50LmlubmVySFRNTCA9IElTX0VNUFRZX0lOUFVUID8gZW1wdHlIVE1MIDogZGlydHlQYXlsb2FkO1xuICAgICAgfSBjYXRjaCAoXykge1xuICAgICAgICAvLyBTeW50YXggZXJyb3IgaWYgZGlydHlQYXlsb2FkIGlzIGludmFsaWQgeG1sXG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IGJvZHkgPSBkb2MuYm9keSB8fCBkb2MuZG9jdW1lbnRFbGVtZW50O1xuICAgIGlmIChkaXJ0eSAmJiBsZWFkaW5nV2hpdGVzcGFjZSkge1xuICAgICAgYm9keS5pbnNlcnRCZWZvcmUoZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUobGVhZGluZ1doaXRlc3BhY2UpLCBib2R5LmNoaWxkTm9kZXNbMF0gfHwgbnVsbCk7XG4gICAgfVxuICAgIC8qIFdvcmsgb24gd2hvbGUgZG9jdW1lbnQgb3IganVzdCBpdHMgYm9keSAqL1xuICAgIGlmIChOQU1FU1BBQ0UgPT09IEhUTUxfTkFNRVNQQUNFKSB7XG4gICAgICByZXR1cm4gZ2V0RWxlbWVudHNCeVRhZ05hbWUuY2FsbChkb2MsIFdIT0xFX0RPQ1VNRU5UID8gJ2h0bWwnIDogJ2JvZHknKVswXTtcbiAgICB9XG4gICAgcmV0dXJuIFdIT0xFX0RPQ1VNRU5UID8gZG9jLmRvY3VtZW50RWxlbWVudCA6IGJvZHk7XG4gIH07XG4gIC8qKlxuICAgKiBDcmVhdGVzIGEgTm9kZUl0ZXJhdG9yIG9iamVjdCB0aGF0IHlvdSBjYW4gdXNlIHRvIHRyYXZlcnNlIGZpbHRlcmVkIGxpc3RzIG9mIG5vZGVzIG9yIGVsZW1lbnRzIGluIGEgZG9jdW1lbnQuXG4gICAqXG4gICAqIEBwYXJhbSByb290IFRoZSByb290IGVsZW1lbnQgb3Igbm9kZSB0byBzdGFydCB0cmF2ZXJzaW5nIG9uLlxuICAgKiBAcmV0dXJuIFRoZSBjcmVhdGVkIE5vZGVJdGVyYXRvclxuICAgKi9cbiAgY29uc3QgX2NyZWF0ZU5vZGVJdGVyYXRvciA9IGZ1bmN0aW9uIF9jcmVhdGVOb2RlSXRlcmF0b3Iocm9vdCkge1xuICAgIHJldHVybiBjcmVhdGVOb2RlSXRlcmF0b3IuY2FsbChyb290Lm93bmVyRG9jdW1lbnQgfHwgcm9vdCwgcm9vdCxcbiAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tYml0d2lzZVxuICAgIE5vZGVGaWx0ZXIuU0hPV19FTEVNRU5UIHwgTm9kZUZpbHRlci5TSE9XX0NPTU1FTlQgfCBOb2RlRmlsdGVyLlNIT1dfVEVYVCB8IE5vZGVGaWx0ZXIuU0hPV19QUk9DRVNTSU5HX0lOU1RSVUNUSU9OIHwgTm9kZUZpbHRlci5TSE9XX0NEQVRBX1NFQ1RJT04sIG51bGwpO1xuICB9O1xuICAvKipcbiAgICogX2lzQ2xvYmJlcmVkXG4gICAqXG4gICAqIEBwYXJhbSBlbGVtZW50IGVsZW1lbnQgdG8gY2hlY2sgZm9yIGNsb2JiZXJpbmcgYXR0YWNrc1xuICAgKiBAcmV0dXJuIHRydWUgaWYgY2xvYmJlcmVkLCBmYWxzZSBpZiBzYWZlXG4gICAqL1xuICBjb25zdCBfaXNDbG9iYmVyZWQgPSBmdW5jdGlvbiBfaXNDbG9iYmVyZWQoZWxlbWVudCkge1xuICAgIHJldHVybiBlbGVtZW50IGluc3RhbmNlb2YgSFRNTEZvcm1FbGVtZW50ICYmICh0eXBlb2YgZWxlbWVudC5ub2RlTmFtZSAhPT0gJ3N0cmluZycgfHwgdHlwZW9mIGVsZW1lbnQudGV4dENvbnRlbnQgIT09ICdzdHJpbmcnIHx8IHR5cGVvZiBlbGVtZW50LnJlbW92ZUNoaWxkICE9PSAnZnVuY3Rpb24nIHx8ICEoZWxlbWVudC5hdHRyaWJ1dGVzIGluc3RhbmNlb2YgTmFtZWROb2RlTWFwKSB8fCB0eXBlb2YgZWxlbWVudC5yZW1vdmVBdHRyaWJ1dGUgIT09ICdmdW5jdGlvbicgfHwgdHlwZW9mIGVsZW1lbnQuc2V0QXR0cmlidXRlICE9PSAnZnVuY3Rpb24nIHx8IHR5cGVvZiBlbGVtZW50Lm5hbWVzcGFjZVVSSSAhPT0gJ3N0cmluZycgfHwgdHlwZW9mIGVsZW1lbnQuaW5zZXJ0QmVmb3JlICE9PSAnZnVuY3Rpb24nIHx8IHR5cGVvZiBlbGVtZW50Lmhhc0NoaWxkTm9kZXMgIT09ICdmdW5jdGlvbicpO1xuICB9O1xuICAvKipcbiAgICogQ2hlY2tzIHdoZXRoZXIgdGhlIGdpdmVuIG9iamVjdCBpcyBhIERPTSBub2RlLlxuICAgKlxuICAgKiBAcGFyYW0gdmFsdWUgb2JqZWN0IHRvIGNoZWNrIHdoZXRoZXIgaXQncyBhIERPTSBub2RlXG4gICAqIEByZXR1cm4gdHJ1ZSBpcyBvYmplY3QgaXMgYSBET00gbm9kZVxuICAgKi9cbiAgY29uc3QgX2lzTm9kZSA9IGZ1bmN0aW9uIF9pc05vZGUodmFsdWUpIHtcbiAgICByZXR1cm4gdHlwZW9mIE5vZGUgPT09ICdmdW5jdGlvbicgJiYgdmFsdWUgaW5zdGFuY2VvZiBOb2RlO1xuICB9O1xuICBmdW5jdGlvbiBfZXhlY3V0ZUhvb2tzKGhvb2tzLCBjdXJyZW50Tm9kZSwgZGF0YSkge1xuICAgIGFycmF5Rm9yRWFjaChob29rcywgaG9vayA9PiB7XG4gICAgICBob29rLmNhbGwoRE9NUHVyaWZ5LCBjdXJyZW50Tm9kZSwgZGF0YSwgQ09ORklHKTtcbiAgICB9KTtcbiAgfVxuICAvKipcbiAgICogX3Nhbml0aXplRWxlbWVudHNcbiAgICpcbiAgICogQHByb3RlY3Qgbm9kZU5hbWVcbiAgICogQHByb3RlY3QgdGV4dENvbnRlbnRcbiAgICogQHByb3RlY3QgcmVtb3ZlQ2hpbGRcbiAgICogQHBhcmFtIGN1cnJlbnROb2RlIHRvIGNoZWNrIGZvciBwZXJtaXNzaW9uIHRvIGV4aXN0XG4gICAqIEByZXR1cm4gdHJ1ZSBpZiBub2RlIHdhcyBraWxsZWQsIGZhbHNlIGlmIGxlZnQgYWxpdmVcbiAgICovXG4gIGNvbnN0IF9zYW5pdGl6ZUVsZW1lbnRzID0gZnVuY3Rpb24gX3Nhbml0aXplRWxlbWVudHMoY3VycmVudE5vZGUpIHtcbiAgICBsZXQgY29udGVudCA9IG51bGw7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYmVmb3JlU2FuaXRpemVFbGVtZW50cywgY3VycmVudE5vZGUsIG51bGwpO1xuICAgIC8qIENoZWNrIGlmIGVsZW1lbnQgaXMgY2xvYmJlcmVkIG9yIGNhbiBjbG9iYmVyICovXG4gICAgaWYgKF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogTm93IGxldCdzIGNoZWNrIHRoZSBlbGVtZW50J3MgdHlwZSBhbmQgbmFtZSAqL1xuICAgIGNvbnN0IHRhZ05hbWUgPSB0cmFuc2Zvcm1DYXNlRnVuYyhjdXJyZW50Tm9kZS5ub2RlTmFtZSk7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MudXBvblNhbml0aXplRWxlbWVudCwgY3VycmVudE5vZGUsIHtcbiAgICAgIHRhZ05hbWUsXG4gICAgICBhbGxvd2VkVGFnczogQUxMT1dFRF9UQUdTXG4gICAgfSk7XG4gICAgLyogRGV0ZWN0IG1YU1MgYXR0ZW1wdHMgYWJ1c2luZyBuYW1lc3BhY2UgY29uZnVzaW9uICovXG4gICAgaWYgKGN1cnJlbnROb2RlLmhhc0NoaWxkTm9kZXMoKSAmJiAhX2lzTm9kZShjdXJyZW50Tm9kZS5maXJzdEVsZW1lbnRDaGlsZCkgJiYgcmVnRXhwVGVzdCgvPFsvXFx3IV0vZywgY3VycmVudE5vZGUuaW5uZXJIVE1MKSAmJiByZWdFeHBUZXN0KC88Wy9cXHchXS9nLCBjdXJyZW50Tm9kZS50ZXh0Q29udGVudCkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogUmVtb3ZlIGFueSBvY2N1cnJlbmNlIG9mIHByb2Nlc3NpbmcgaW5zdHJ1Y3Rpb25zICovXG4gICAgaWYgKGN1cnJlbnROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUucHJvZ3Jlc3NpbmdJbnN0cnVjdGlvbikge1xuICAgICAgX2ZvcmNlUmVtb3ZlKGN1cnJlbnROb2RlKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvKiBSZW1vdmUgYW55IGtpbmQgb2YgcG9zc2libHkgaGFybWZ1bCBjb21tZW50cyAqL1xuICAgIGlmIChTQUZFX0ZPUl9YTUwgJiYgY3VycmVudE5vZGUubm9kZVR5cGUgPT09IE5PREVfVFlQRS5jb21tZW50ICYmIHJlZ0V4cFRlc3QoLzxbL1xcd10vZywgY3VycmVudE5vZGUuZGF0YSkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogUmVtb3ZlIGVsZW1lbnQgaWYgYW55dGhpbmcgZm9yYmlkcyBpdHMgcHJlc2VuY2UgKi9cbiAgICBpZiAoIUFMTE9XRURfVEFHU1t0YWdOYW1lXSB8fCBGT1JCSURfVEFHU1t0YWdOYW1lXSkge1xuICAgICAgLyogQ2hlY2sgaWYgd2UgaGF2ZSBhIGN1c3RvbSBlbGVtZW50IHRvIGhhbmRsZSAqL1xuICAgICAgaWYgKCFGT1JCSURfVEFHU1t0YWdOYW1lXSAmJiBfaXNCYXNpY0N1c3RvbUVsZW1lbnQodGFnTmFtZSkpIHtcbiAgICAgICAgaWYgKENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayBpbnN0YW5jZW9mIFJlZ0V4cCAmJiByZWdFeHBUZXN0KENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjaywgdGFnTmFtZSkpIHtcbiAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayBpbnN0YW5jZW9mIEZ1bmN0aW9uICYmIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLnRhZ05hbWVDaGVjayh0YWdOYW1lKSkge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLyogS2VlcCBjb250ZW50IGV4Y2VwdCBmb3IgYmFkLWxpc3RlZCBlbGVtZW50cyAqL1xuICAgICAgaWYgKEtFRVBfQ09OVEVOVCAmJiAhRk9SQklEX0NPTlRFTlRTW3RhZ05hbWVdKSB7XG4gICAgICAgIGNvbnN0IHBhcmVudE5vZGUgPSBnZXRQYXJlbnROb2RlKGN1cnJlbnROb2RlKSB8fCBjdXJyZW50Tm9kZS5wYXJlbnROb2RlO1xuICAgICAgICBjb25zdCBjaGlsZE5vZGVzID0gZ2V0Q2hpbGROb2RlcyhjdXJyZW50Tm9kZSkgfHwgY3VycmVudE5vZGUuY2hpbGROb2RlcztcbiAgICAgICAgaWYgKGNoaWxkTm9kZXMgJiYgcGFyZW50Tm9kZSkge1xuICAgICAgICAgIGNvbnN0IGNoaWxkQ291bnQgPSBjaGlsZE5vZGVzLmxlbmd0aDtcbiAgICAgICAgICBmb3IgKGxldCBpID0gY2hpbGRDb3VudCAtIDE7IGkgPj0gMDsgLS1pKSB7XG4gICAgICAgICAgICBjb25zdCBjaGlsZENsb25lID0gY2xvbmVOb2RlKGNoaWxkTm9kZXNbaV0sIHRydWUpO1xuICAgICAgICAgICAgY2hpbGRDbG9uZS5fX3JlbW92YWxDb3VudCA9IChjdXJyZW50Tm9kZS5fX3JlbW92YWxDb3VudCB8fCAwKSArIDE7XG4gICAgICAgICAgICBwYXJlbnROb2RlLmluc2VydEJlZm9yZShjaGlsZENsb25lLCBnZXROZXh0U2libGluZyhjdXJyZW50Tm9kZSkpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgX2ZvcmNlUmVtb3ZlKGN1cnJlbnROb2RlKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICAvKiBDaGVjayB3aGV0aGVyIGVsZW1lbnQgaGFzIGEgdmFsaWQgbmFtZXNwYWNlICovXG4gICAgaWYgKGN1cnJlbnROb2RlIGluc3RhbmNlb2YgRWxlbWVudCAmJiAhX2NoZWNrVmFsaWROYW1lc3BhY2UoY3VycmVudE5vZGUpKSB7XG4gICAgICBfZm9yY2VSZW1vdmUoY3VycmVudE5vZGUpO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIC8qIE1ha2Ugc3VyZSB0aGF0IG9sZGVyIGJyb3dzZXJzIGRvbid0IGdldCBmYWxsYmFjay10YWcgbVhTUyAqL1xuICAgIGlmICgodGFnTmFtZSA9PT0gJ25vc2NyaXB0JyB8fCB0YWdOYW1lID09PSAnbm9lbWJlZCcgfHwgdGFnTmFtZSA9PT0gJ25vZnJhbWVzJykgJiYgcmVnRXhwVGVzdCgvPFxcL25vKHNjcmlwdHxlbWJlZHxmcmFtZXMpL2ksIGN1cnJlbnROb2RlLmlubmVySFRNTCkpIHtcbiAgICAgIF9mb3JjZVJlbW92ZShjdXJyZW50Tm9kZSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgLyogU2FuaXRpemUgZWxlbWVudCBjb250ZW50IHRvIGJlIHRlbXBsYXRlLXNhZmUgKi9cbiAgICBpZiAoU0FGRV9GT1JfVEVNUExBVEVTICYmIGN1cnJlbnROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUudGV4dCkge1xuICAgICAgLyogR2V0IHRoZSBlbGVtZW50J3MgdGV4dCBjb250ZW50ICovXG4gICAgICBjb250ZW50ID0gY3VycmVudE5vZGUudGV4dENvbnRlbnQ7XG4gICAgICBhcnJheUZvckVhY2goW01VU1RBQ0hFX0VYUFIsIEVSQl9FWFBSLCBUTVBMSVRfRVhQUl0sIGV4cHIgPT4ge1xuICAgICAgICBjb250ZW50ID0gc3RyaW5nUmVwbGFjZShjb250ZW50LCBleHByLCAnICcpO1xuICAgICAgfSk7XG4gICAgICBpZiAoY3VycmVudE5vZGUudGV4dENvbnRlbnQgIT09IGNvbnRlbnQpIHtcbiAgICAgICAgYXJyYXlQdXNoKERPTVB1cmlmeS5yZW1vdmVkLCB7XG4gICAgICAgICAgZWxlbWVudDogY3VycmVudE5vZGUuY2xvbmVOb2RlKClcbiAgICAgICAgfSk7XG4gICAgICAgIGN1cnJlbnROb2RlLnRleHRDb250ZW50ID0gY29udGVudDtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYWZ0ZXJTYW5pdGl6ZUVsZW1lbnRzLCBjdXJyZW50Tm9kZSwgbnVsbCk7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9O1xuICAvKipcbiAgICogX2lzVmFsaWRBdHRyaWJ1dGVcbiAgICpcbiAgICogQHBhcmFtIGxjVGFnIExvd2VyY2FzZSB0YWcgbmFtZSBvZiBjb250YWluaW5nIGVsZW1lbnQuXG4gICAqIEBwYXJhbSBsY05hbWUgTG93ZXJjYXNlIGF0dHJpYnV0ZSBuYW1lLlxuICAgKiBAcGFyYW0gdmFsdWUgQXR0cmlidXRlIHZhbHVlLlxuICAgKiBAcmV0dXJuIFJldHVybnMgdHJ1ZSBpZiBgdmFsdWVgIGlzIHZhbGlkLCBvdGhlcndpc2UgZmFsc2UuXG4gICAqL1xuICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgY29tcGxleGl0eVxuICBjb25zdCBfaXNWYWxpZEF0dHJpYnV0ZSA9IGZ1bmN0aW9uIF9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKSB7XG4gICAgLyogTWFrZSBzdXJlIGF0dHJpYnV0ZSBjYW5ub3QgY2xvYmJlciAqL1xuICAgIGlmIChTQU5JVElaRV9ET00gJiYgKGxjTmFtZSA9PT0gJ2lkJyB8fCBsY05hbWUgPT09ICduYW1lJykgJiYgKHZhbHVlIGluIGRvY3VtZW50IHx8IHZhbHVlIGluIGZvcm1FbGVtZW50KSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICAvKiBBbGxvdyB2YWxpZCBkYXRhLSogYXR0cmlidXRlczogQXQgbGVhc3Qgb25lIGNoYXJhY3RlciBhZnRlciBcIi1cIlxuICAgICAgICAoaHR0cHM6Ly9odG1sLnNwZWMud2hhdHdnLm9yZy9tdWx0aXBhZ2UvZG9tLmh0bWwjZW1iZWRkaW5nLWN1c3RvbS1ub24tdmlzaWJsZS1kYXRhLXdpdGgtdGhlLWRhdGEtKi1hdHRyaWJ1dGVzKVxuICAgICAgICBYTUwtY29tcGF0aWJsZSAoaHR0cHM6Ly9odG1sLnNwZWMud2hhdHdnLm9yZy9tdWx0aXBhZ2UvaW5mcmFzdHJ1Y3R1cmUuaHRtbCN4bWwtY29tcGF0aWJsZSBhbmQgaHR0cDovL3d3dy53My5vcmcvVFIveG1sLyNkMGU4MDQpXG4gICAgICAgIFdlIGRvbid0IG5lZWQgdG8gY2hlY2sgdGhlIHZhbHVlOyBpdCdzIGFsd2F5cyBVUkkgc2FmZS4gKi9cbiAgICBpZiAoQUxMT1dfREFUQV9BVFRSICYmICFGT1JCSURfQVRUUltsY05hbWVdICYmIHJlZ0V4cFRlc3QoREFUQV9BVFRSLCBsY05hbWUpKSA7IGVsc2UgaWYgKEFMTE9XX0FSSUFfQVRUUiAmJiByZWdFeHBUZXN0KEFSSUFfQVRUUiwgbGNOYW1lKSkgOyBlbHNlIGlmICghQUxMT1dFRF9BVFRSW2xjTmFtZV0gfHwgRk9SQklEX0FUVFJbbGNOYW1lXSkge1xuICAgICAgaWYgKFxuICAgICAgLy8gRmlyc3QgY29uZGl0aW9uIGRvZXMgYSB2ZXJ5IGJhc2ljIGNoZWNrIGlmIGEpIGl0J3MgYmFzaWNhbGx5IGEgdmFsaWQgY3VzdG9tIGVsZW1lbnQgdGFnbmFtZSBBTkRcbiAgICAgIC8vIGIpIGlmIHRoZSB0YWdOYW1lIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcudGFnTmFtZUNoZWNrXG4gICAgICAvLyBhbmQgYykgaWYgdGhlIGF0dHJpYnV0ZSBuYW1lIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrXG4gICAgICBfaXNCYXNpY0N1c3RvbUVsZW1lbnQobGNUYWcpICYmIChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBSZWdFeHAgJiYgcmVnRXhwVGVzdChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2ssIGxjVGFnKSB8fCBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBGdW5jdGlvbiAmJiBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sobGNUYWcpKSAmJiAoQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrIGluc3RhbmNlb2YgUmVnRXhwICYmIHJlZ0V4cFRlc3QoQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYXR0cmlidXRlTmFtZUNoZWNrLCBsY05hbWUpIHx8IENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayBpbnN0YW5jZW9mIEZ1bmN0aW9uICYmIENVU1RPTV9FTEVNRU5UX0hBTkRMSU5HLmF0dHJpYnV0ZU5hbWVDaGVjayhsY05hbWUpKSB8fFxuICAgICAgLy8gQWx0ZXJuYXRpdmUsIHNlY29uZCBjb25kaXRpb24gY2hlY2tzIGlmIGl0J3MgYW4gYGlzYC1hdHRyaWJ1dGUsIEFORFxuICAgICAgLy8gdGhlIHZhbHVlIHBhc3NlcyB3aGF0ZXZlciB0aGUgdXNlciBoYXMgY29uZmlndXJlZCBmb3IgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcudGFnTmFtZUNoZWNrXG4gICAgICBsY05hbWUgPT09ICdpcycgJiYgQ1VTVE9NX0VMRU1FTlRfSEFORExJTkcuYWxsb3dDdXN0b21pemVkQnVpbHRJbkVsZW1lbnRzICYmIChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBSZWdFeHAgJiYgcmVnRXhwVGVzdChDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2ssIHZhbHVlKSB8fCBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sgaW5zdGFuY2VvZiBGdW5jdGlvbiAmJiBDVVNUT01fRUxFTUVOVF9IQU5ETElORy50YWdOYW1lQ2hlY2sodmFsdWUpKSkgOyBlbHNlIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgLyogQ2hlY2sgdmFsdWUgaXMgc2FmZS4gRmlyc3QsIGlzIGF0dHIgaW5lcnQ/IElmIHNvLCBpcyBzYWZlICovXG4gICAgfSBlbHNlIGlmIChVUklfU0FGRV9BVFRSSUJVVEVTW2xjTmFtZV0pIDsgZWxzZSBpZiAocmVnRXhwVGVzdChJU19BTExPV0VEX1VSSSQxLCBzdHJpbmdSZXBsYWNlKHZhbHVlLCBBVFRSX1dISVRFU1BBQ0UsICcnKSkpIDsgZWxzZSBpZiAoKGxjTmFtZSA9PT0gJ3NyYycgfHwgbGNOYW1lID09PSAneGxpbms6aHJlZicgfHwgbGNOYW1lID09PSAnaHJlZicpICYmIGxjVGFnICE9PSAnc2NyaXB0JyAmJiBzdHJpbmdJbmRleE9mKHZhbHVlLCAnZGF0YTonKSA9PT0gMCAmJiBEQVRBX1VSSV9UQUdTW2xjVGFnXSkgOyBlbHNlIGlmIChBTExPV19VTktOT1dOX1BST1RPQ09MUyAmJiAhcmVnRXhwVGVzdChJU19TQ1JJUFRfT1JfREFUQSwgc3RyaW5nUmVwbGFjZSh2YWx1ZSwgQVRUUl9XSElURVNQQUNFLCAnJykpKSA7IGVsc2UgaWYgKHZhbHVlKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBlbHNlIDtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfTtcbiAgLyoqXG4gICAqIF9pc0Jhc2ljQ3VzdG9tRWxlbWVudFxuICAgKiBjaGVja3MgaWYgYXQgbGVhc3Qgb25lIGRhc2ggaXMgaW5jbHVkZWQgaW4gdGFnTmFtZSwgYW5kIGl0J3Mgbm90IHRoZSBmaXJzdCBjaGFyXG4gICAqIGZvciBtb3JlIHNvcGhpc3RpY2F0ZWQgY2hlY2tpbmcgc2VlIGh0dHBzOi8vZ2l0aHViLmNvbS9zaW5kcmVzb3JodXMvdmFsaWRhdGUtZWxlbWVudC1uYW1lXG4gICAqXG4gICAqIEBwYXJhbSB0YWdOYW1lIG5hbWUgb2YgdGhlIHRhZyBvZiB0aGUgbm9kZSB0byBzYW5pdGl6ZVxuICAgKiBAcmV0dXJucyBSZXR1cm5zIHRydWUgaWYgdGhlIHRhZyBuYW1lIG1lZXRzIHRoZSBiYXNpYyBjcml0ZXJpYSBmb3IgYSBjdXN0b20gZWxlbWVudCwgb3RoZXJ3aXNlIGZhbHNlLlxuICAgKi9cbiAgY29uc3QgX2lzQmFzaWNDdXN0b21FbGVtZW50ID0gZnVuY3Rpb24gX2lzQmFzaWNDdXN0b21FbGVtZW50KHRhZ05hbWUpIHtcbiAgICByZXR1cm4gdGFnTmFtZSAhPT0gJ2Fubm90YXRpb24teG1sJyAmJiBzdHJpbmdNYXRjaCh0YWdOYW1lLCBDVVNUT01fRUxFTUVOVCk7XG4gIH07XG4gIC8qKlxuICAgKiBfc2FuaXRpemVBdHRyaWJ1dGVzXG4gICAqXG4gICAqIEBwcm90ZWN0IGF0dHJpYnV0ZXNcbiAgICogQHByb3RlY3Qgbm9kZU5hbWVcbiAgICogQHByb3RlY3QgcmVtb3ZlQXR0cmlidXRlXG4gICAqIEBwcm90ZWN0IHNldEF0dHJpYnV0ZVxuICAgKlxuICAgKiBAcGFyYW0gY3VycmVudE5vZGUgdG8gc2FuaXRpemVcbiAgICovXG4gIGNvbnN0IF9zYW5pdGl6ZUF0dHJpYnV0ZXMgPSBmdW5jdGlvbiBfc2FuaXRpemVBdHRyaWJ1dGVzKGN1cnJlbnROb2RlKSB7XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYmVmb3JlU2FuaXRpemVBdHRyaWJ1dGVzLCBjdXJyZW50Tm9kZSwgbnVsbCk7XG4gICAgY29uc3Qge1xuICAgICAgYXR0cmlidXRlc1xuICAgIH0gPSBjdXJyZW50Tm9kZTtcbiAgICAvKiBDaGVjayBpZiB3ZSBoYXZlIGF0dHJpYnV0ZXM7IGlmIG5vdCB3ZSBtaWdodCBoYXZlIGEgdGV4dCBub2RlICovXG4gICAgaWYgKCFhdHRyaWJ1dGVzIHx8IF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaG9va0V2ZW50ID0ge1xuICAgICAgYXR0ck5hbWU6ICcnLFxuICAgICAgYXR0clZhbHVlOiAnJyxcbiAgICAgIGtlZXBBdHRyOiB0cnVlLFxuICAgICAgYWxsb3dlZEF0dHJpYnV0ZXM6IEFMTE9XRURfQVRUUixcbiAgICAgIGZvcmNlS2VlcEF0dHI6IHVuZGVmaW5lZFxuICAgIH07XG4gICAgbGV0IGwgPSBhdHRyaWJ1dGVzLmxlbmd0aDtcbiAgICAvKiBHbyBiYWNrd2FyZHMgb3ZlciBhbGwgYXR0cmlidXRlczsgc2FmZWx5IHJlbW92ZSBiYWQgb25lcyAqL1xuICAgIHdoaWxlIChsLS0pIHtcbiAgICAgIGNvbnN0IGF0dHIgPSBhdHRyaWJ1dGVzW2xdO1xuICAgICAgY29uc3Qge1xuICAgICAgICBuYW1lLFxuICAgICAgICBuYW1lc3BhY2VVUkksXG4gICAgICAgIHZhbHVlOiBhdHRyVmFsdWVcbiAgICAgIH0gPSBhdHRyO1xuICAgICAgY29uc3QgbGNOYW1lID0gdHJhbnNmb3JtQ2FzZUZ1bmMobmFtZSk7XG4gICAgICBsZXQgdmFsdWUgPSBuYW1lID09PSAndmFsdWUnID8gYXR0clZhbHVlIDogc3RyaW5nVHJpbShhdHRyVmFsdWUpO1xuICAgICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgICAgaG9va0V2ZW50LmF0dHJOYW1lID0gbGNOYW1lO1xuICAgICAgaG9va0V2ZW50LmF0dHJWYWx1ZSA9IHZhbHVlO1xuICAgICAgaG9va0V2ZW50LmtlZXBBdHRyID0gdHJ1ZTtcbiAgICAgIGhvb2tFdmVudC5mb3JjZUtlZXBBdHRyID0gdW5kZWZpbmVkOyAvLyBBbGxvd3MgZGV2ZWxvcGVycyB0byBzZWUgdGhpcyBpcyBhIHByb3BlcnR5IHRoZXkgY2FuIHNldFxuICAgICAgX2V4ZWN1dGVIb29rcyhob29rcy51cG9uU2FuaXRpemVBdHRyaWJ1dGUsIGN1cnJlbnROb2RlLCBob29rRXZlbnQpO1xuICAgICAgdmFsdWUgPSBob29rRXZlbnQuYXR0clZhbHVlO1xuICAgICAgLyogRnVsbCBET00gQ2xvYmJlcmluZyBwcm90ZWN0aW9uIHZpYSBuYW1lc3BhY2UgaXNvbGF0aW9uLFxuICAgICAgICogUHJlZml4IGlkIGFuZCBuYW1lIGF0dHJpYnV0ZXMgd2l0aCBgdXNlci1jb250ZW50LWBcbiAgICAgICAqL1xuICAgICAgaWYgKFNBTklUSVpFX05BTUVEX1BST1BTICYmIChsY05hbWUgPT09ICdpZCcgfHwgbGNOYW1lID09PSAnbmFtZScpKSB7XG4gICAgICAgIC8vIFJlbW92ZSB0aGUgYXR0cmlidXRlIHdpdGggdGhpcyB2YWx1ZVxuICAgICAgICBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGN1cnJlbnROb2RlKTtcbiAgICAgICAgLy8gUHJlZml4IHRoZSB2YWx1ZSBhbmQgbGF0ZXIgcmUtY3JlYXRlIHRoZSBhdHRyaWJ1dGUgd2l0aCB0aGUgc2FuaXRpemVkIHZhbHVlXG4gICAgICAgIHZhbHVlID0gU0FOSVRJWkVfTkFNRURfUFJPUFNfUFJFRklYICsgdmFsdWU7XG4gICAgICB9XG4gICAgICAvKiBXb3JrIGFyb3VuZCBhIHNlY3VyaXR5IGlzc3VlIHdpdGggY29tbWVudHMgaW5zaWRlIGF0dHJpYnV0ZXMgKi9cbiAgICAgIGlmIChTQUZFX0ZPUl9YTUwgJiYgcmVnRXhwVGVzdCgvKCgtLSE/fF0pPil8PFxcLyhzdHlsZXx0aXRsZSkvaSwgdmFsdWUpKSB7XG4gICAgICAgIF9yZW1vdmVBdHRyaWJ1dGUobmFtZSwgY3VycmVudE5vZGUpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIC8qIERpZCB0aGUgaG9va3MgYXBwcm92ZSBvZiB0aGUgYXR0cmlidXRlPyAqL1xuICAgICAgaWYgKGhvb2tFdmVudC5mb3JjZUtlZXBBdHRyKSB7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgLyogUmVtb3ZlIGF0dHJpYnV0ZSAqL1xuICAgICAgX3JlbW92ZUF0dHJpYnV0ZShuYW1lLCBjdXJyZW50Tm9kZSk7XG4gICAgICAvKiBEaWQgdGhlIGhvb2tzIGFwcHJvdmUgb2YgdGhlIGF0dHJpYnV0ZT8gKi9cbiAgICAgIGlmICghaG9va0V2ZW50LmtlZXBBdHRyKSB7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgLyogV29yayBhcm91bmQgYSBzZWN1cml0eSBpc3N1ZSBpbiBqUXVlcnkgMy4wICovXG4gICAgICBpZiAoIUFMTE9XX1NFTEZfQ0xPU0VfSU5fQVRUUiAmJiByZWdFeHBUZXN0KC9cXC8+L2ksIHZhbHVlKSkge1xuICAgICAgICBfcmVtb3ZlQXR0cmlidXRlKG5hbWUsIGN1cnJlbnROb2RlKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICAvKiBTYW5pdGl6ZSBhdHRyaWJ1dGUgY29udGVudCB0byBiZSB0ZW1wbGF0ZS1zYWZlICovXG4gICAgICBpZiAoU0FGRV9GT1JfVEVNUExBVEVTKSB7XG4gICAgICAgIGFycmF5Rm9yRWFjaChbTVVTVEFDSEVfRVhQUiwgRVJCX0VYUFIsIFRNUExJVF9FWFBSXSwgZXhwciA9PiB7XG4gICAgICAgICAgdmFsdWUgPSBzdHJpbmdSZXBsYWNlKHZhbHVlLCBleHByLCAnICcpO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICAgIC8qIElzIGB2YWx1ZWAgdmFsaWQgZm9yIHRoaXMgYXR0cmlidXRlPyAqL1xuICAgICAgY29uc3QgbGNUYWcgPSB0cmFuc2Zvcm1DYXNlRnVuYyhjdXJyZW50Tm9kZS5ub2RlTmFtZSk7XG4gICAgICBpZiAoIV9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKSkge1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIC8qIEhhbmRsZSBhdHRyaWJ1dGVzIHRoYXQgcmVxdWlyZSBUcnVzdGVkIFR5cGVzICovXG4gICAgICBpZiAodHJ1c3RlZFR5cGVzUG9saWN5ICYmIHR5cGVvZiB0cnVzdGVkVHlwZXMgPT09ICdvYmplY3QnICYmIHR5cGVvZiB0cnVzdGVkVHlwZXMuZ2V0QXR0cmlidXRlVHlwZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBpZiAobmFtZXNwYWNlVVJJKSA7IGVsc2Uge1xuICAgICAgICAgIHN3aXRjaCAodHJ1c3RlZFR5cGVzLmdldEF0dHJpYnV0ZVR5cGUobGNUYWcsIGxjTmFtZSkpIHtcbiAgICAgICAgICAgIGNhc2UgJ1RydXN0ZWRIVE1MJzpcbiAgICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIHZhbHVlID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwodmFsdWUpO1xuICAgICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICBjYXNlICdUcnVzdGVkU2NyaXB0VVJMJzpcbiAgICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIHZhbHVlID0gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZVNjcmlwdFVSTCh2YWx1ZSk7XG4gICAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8qIEhhbmRsZSBpbnZhbGlkIGRhdGEtKiBhdHRyaWJ1dGUgc2V0IGJ5IHRyeS1jYXRjaGluZyBpdCAqL1xuICAgICAgdHJ5IHtcbiAgICAgICAgaWYgKG5hbWVzcGFjZVVSSSkge1xuICAgICAgICAgIGN1cnJlbnROb2RlLnNldEF0dHJpYnV0ZU5TKG5hbWVzcGFjZVVSSSwgbmFtZSwgdmFsdWUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8qIEZhbGxiYWNrIHRvIHNldEF0dHJpYnV0ZSgpIGZvciBicm93c2VyLXVucmVjb2duaXplZCBuYW1lc3BhY2VzIGUuZy4gXCJ4LXNjaGVtYVwiLiAqL1xuICAgICAgICAgIGN1cnJlbnROb2RlLnNldEF0dHJpYnV0ZShuYW1lLCB2YWx1ZSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKF9pc0Nsb2JiZXJlZChjdXJyZW50Tm9kZSkpIHtcbiAgICAgICAgICBfZm9yY2VSZW1vdmUoY3VycmVudE5vZGUpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGFycmF5UG9wKERPTVB1cmlmeS5yZW1vdmVkKTtcbiAgICAgICAgfVxuICAgICAgfSBjYXRjaCAoXykge31cbiAgICB9XG4gICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgIF9leGVjdXRlSG9va3MoaG9va3MuYWZ0ZXJTYW5pdGl6ZUF0dHJpYnV0ZXMsIGN1cnJlbnROb2RlLCBudWxsKTtcbiAgfTtcbiAgLyoqXG4gICAqIF9zYW5pdGl6ZVNoYWRvd0RPTVxuICAgKlxuICAgKiBAcGFyYW0gZnJhZ21lbnQgdG8gaXRlcmF0ZSBvdmVyIHJlY3Vyc2l2ZWx5XG4gICAqL1xuICBjb25zdCBfc2FuaXRpemVTaGFkb3dET00gPSBmdW5jdGlvbiBfc2FuaXRpemVTaGFkb3dET00oZnJhZ21lbnQpIHtcbiAgICBsZXQgc2hhZG93Tm9kZSA9IG51bGw7XG4gICAgY29uc3Qgc2hhZG93SXRlcmF0b3IgPSBfY3JlYXRlTm9kZUl0ZXJhdG9yKGZyYWdtZW50KTtcbiAgICAvKiBFeGVjdXRlIGEgaG9vayBpZiBwcmVzZW50ICovXG4gICAgX2V4ZWN1dGVIb29rcyhob29rcy5iZWZvcmVTYW5pdGl6ZVNoYWRvd0RPTSwgZnJhZ21lbnQsIG51bGwpO1xuICAgIHdoaWxlIChzaGFkb3dOb2RlID0gc2hhZG93SXRlcmF0b3IubmV4dE5vZGUoKSkge1xuICAgICAgLyogRXhlY3V0ZSBhIGhvb2sgaWYgcHJlc2VudCAqL1xuICAgICAgX2V4ZWN1dGVIb29rcyhob29rcy51cG9uU2FuaXRpemVTaGFkb3dOb2RlLCBzaGFkb3dOb2RlLCBudWxsKTtcbiAgICAgIC8qIFNhbml0aXplIHRhZ3MgYW5kIGVsZW1lbnRzICovXG4gICAgICBfc2FuaXRpemVFbGVtZW50cyhzaGFkb3dOb2RlKTtcbiAgICAgIC8qIENoZWNrIGF0dHJpYnV0ZXMgbmV4dCAqL1xuICAgICAgX3Nhbml0aXplQXR0cmlidXRlcyhzaGFkb3dOb2RlKTtcbiAgICAgIC8qIERlZXAgc2hhZG93IERPTSBkZXRlY3RlZCAqL1xuICAgICAgaWYgKHNoYWRvd05vZGUuY29udGVudCBpbnN0YW5jZW9mIERvY3VtZW50RnJhZ21lbnQpIHtcbiAgICAgICAgX3Nhbml0aXplU2hhZG93RE9NKHNoYWRvd05vZGUuY29udGVudCk7XG4gICAgICB9XG4gICAgfVxuICAgIC8qIEV4ZWN1dGUgYSBob29rIGlmIHByZXNlbnQgKi9cbiAgICBfZXhlY3V0ZUhvb2tzKGhvb2tzLmFmdGVyU2FuaXRpemVTaGFkb3dET00sIGZyYWdtZW50LCBudWxsKTtcbiAgfTtcbiAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIGNvbXBsZXhpdHlcbiAgRE9NUHVyaWZ5LnNhbml0aXplID0gZnVuY3Rpb24gKGRpcnR5KSB7XG4gICAgbGV0IGNmZyA9IGFyZ3VtZW50cy5sZW5ndGggPiAxICYmIGFyZ3VtZW50c1sxXSAhPT0gdW5kZWZpbmVkID8gYXJndW1lbnRzWzFdIDoge307XG4gICAgbGV0IGJvZHkgPSBudWxsO1xuICAgIGxldCBpbXBvcnRlZE5vZGUgPSBudWxsO1xuICAgIGxldCBjdXJyZW50Tm9kZSA9IG51bGw7XG4gICAgbGV0IHJldHVybk5vZGUgPSBudWxsO1xuICAgIC8qIE1ha2Ugc3VyZSB3ZSBoYXZlIGEgc3RyaW5nIHRvIHNhbml0aXplLlxuICAgICAgRE8gTk9UIHJldHVybiBlYXJseSwgYXMgdGhpcyB3aWxsIHJldHVybiB0aGUgd3JvbmcgdHlwZSBpZlxuICAgICAgdGhlIHVzZXIgaGFzIHJlcXVlc3RlZCBhIERPTSBvYmplY3QgcmF0aGVyIHRoYW4gYSBzdHJpbmcgKi9cbiAgICBJU19FTVBUWV9JTlBVVCA9ICFkaXJ0eTtcbiAgICBpZiAoSVNfRU1QVFlfSU5QVVQpIHtcbiAgICAgIGRpcnR5ID0gJzwhLS0+JztcbiAgICB9XG4gICAgLyogU3RyaW5naWZ5LCBpbiBjYXNlIGRpcnR5IGlzIGFuIG9iamVjdCAqL1xuICAgIGlmICh0eXBlb2YgZGlydHkgIT09ICdzdHJpbmcnICYmICFfaXNOb2RlKGRpcnR5KSkge1xuICAgICAgaWYgKHR5cGVvZiBkaXJ0eS50b1N0cmluZyA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBkaXJ0eSA9IGRpcnR5LnRvU3RyaW5nKCk7XG4gICAgICAgIGlmICh0eXBlb2YgZGlydHkgIT09ICdzdHJpbmcnKSB7XG4gICAgICAgICAgdGhyb3cgdHlwZUVycm9yQ3JlYXRlKCdkaXJ0eSBpcyBub3QgYSBzdHJpbmcsIGFib3J0aW5nJyk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRocm93IHR5cGVFcnJvckNyZWF0ZSgndG9TdHJpbmcgaXMgbm90IGEgZnVuY3Rpb24nKTtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogUmV0dXJuIGRpcnR5IEhUTUwgaWYgRE9NUHVyaWZ5IGNhbm5vdCBydW4gKi9cbiAgICBpZiAoIURPTVB1cmlmeS5pc1N1cHBvcnRlZCkge1xuICAgICAgcmV0dXJuIGRpcnR5O1xuICAgIH1cbiAgICAvKiBBc3NpZ24gY29uZmlnIHZhcnMgKi9cbiAgICBpZiAoIVNFVF9DT05GSUcpIHtcbiAgICAgIF9wYXJzZUNvbmZpZyhjZmcpO1xuICAgIH1cbiAgICAvKiBDbGVhbiB1cCByZW1vdmVkIGVsZW1lbnRzICovXG4gICAgRE9NUHVyaWZ5LnJlbW92ZWQgPSBbXTtcbiAgICAvKiBDaGVjayBpZiBkaXJ0eSBpcyBjb3JyZWN0bHkgdHlwZWQgZm9yIElOX1BMQUNFICovXG4gICAgaWYgKHR5cGVvZiBkaXJ0eSA9PT0gJ3N0cmluZycpIHtcbiAgICAgIElOX1BMQUNFID0gZmFsc2U7XG4gICAgfVxuICAgIGlmIChJTl9QTEFDRSkge1xuICAgICAgLyogRG8gc29tZSBlYXJseSBwcmUtc2FuaXRpemF0aW9uIHRvIGF2b2lkIHVuc2FmZSByb290IG5vZGVzICovXG4gICAgICBpZiAoZGlydHkubm9kZU5hbWUpIHtcbiAgICAgICAgY29uc3QgdGFnTmFtZSA9IHRyYW5zZm9ybUNhc2VGdW5jKGRpcnR5Lm5vZGVOYW1lKTtcbiAgICAgICAgaWYgKCFBTExPV0VEX1RBR1NbdGFnTmFtZV0gfHwgRk9SQklEX1RBR1NbdGFnTmFtZV0pIHtcbiAgICAgICAgICB0aHJvdyB0eXBlRXJyb3JDcmVhdGUoJ3Jvb3Qgbm9kZSBpcyBmb3JiaWRkZW4gYW5kIGNhbm5vdCBiZSBzYW5pdGl6ZWQgaW4tcGxhY2UnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZGlydHkgaW5zdGFuY2VvZiBOb2RlKSB7XG4gICAgICAvKiBJZiBkaXJ0eSBpcyBhIERPTSBlbGVtZW50LCBhcHBlbmQgdG8gYW4gZW1wdHkgZG9jdW1lbnQgdG8gYXZvaWRcbiAgICAgICAgIGVsZW1lbnRzIGJlaW5nIHN0cmlwcGVkIGJ5IHRoZSBwYXJzZXIgKi9cbiAgICAgIGJvZHkgPSBfaW5pdERvY3VtZW50KCc8IS0tLS0+Jyk7XG4gICAgICBpbXBvcnRlZE5vZGUgPSBib2R5Lm93bmVyRG9jdW1lbnQuaW1wb3J0Tm9kZShkaXJ0eSwgdHJ1ZSk7XG4gICAgICBpZiAoaW1wb3J0ZWROb2RlLm5vZGVUeXBlID09PSBOT0RFX1RZUEUuZWxlbWVudCAmJiBpbXBvcnRlZE5vZGUubm9kZU5hbWUgPT09ICdCT0RZJykge1xuICAgICAgICAvKiBOb2RlIGlzIGFscmVhZHkgYSBib2R5LCB1c2UgYXMgaXMgKi9cbiAgICAgICAgYm9keSA9IGltcG9ydGVkTm9kZTtcbiAgICAgIH0gZWxzZSBpZiAoaW1wb3J0ZWROb2RlLm5vZGVOYW1lID09PSAnSFRNTCcpIHtcbiAgICAgICAgYm9keSA9IGltcG9ydGVkTm9kZTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSB1bmljb3JuL3ByZWZlci1kb20tbm9kZS1hcHBlbmRcbiAgICAgICAgYm9keS5hcHBlbmRDaGlsZChpbXBvcnRlZE5vZGUpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvKiBFeGl0IGRpcmVjdGx5IGlmIHdlIGhhdmUgbm90aGluZyB0byBkbyAqL1xuICAgICAgaWYgKCFSRVRVUk5fRE9NICYmICFTQUZFX0ZPUl9URU1QTEFURVMgJiYgIVdIT0xFX0RPQ1VNRU5UICYmXG4gICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgdW5pY29ybi9wcmVmZXItaW5jbHVkZXNcbiAgICAgIGRpcnR5LmluZGV4T2YoJzwnKSA9PT0gLTEpIHtcbiAgICAgICAgcmV0dXJuIHRydXN0ZWRUeXBlc1BvbGljeSAmJiBSRVRVUk5fVFJVU1RFRF9UWVBFID8gdHJ1c3RlZFR5cGVzUG9saWN5LmNyZWF0ZUhUTUwoZGlydHkpIDogZGlydHk7XG4gICAgICB9XG4gICAgICAvKiBJbml0aWFsaXplIHRoZSBkb2N1bWVudCB0byB3b3JrIG9uICovXG4gICAgICBib2R5ID0gX2luaXREb2N1bWVudChkaXJ0eSk7XG4gICAgICAvKiBDaGVjayB3ZSBoYXZlIGEgRE9NIG5vZGUgZnJvbSB0aGUgZGF0YSAqL1xuICAgICAgaWYgKCFib2R5KSB7XG4gICAgICAgIHJldHVybiBSRVRVUk5fRE9NID8gbnVsbCA6IFJFVFVSTl9UUlVTVEVEX1RZUEUgPyBlbXB0eUhUTUwgOiAnJztcbiAgICAgIH1cbiAgICB9XG4gICAgLyogUmVtb3ZlIGZpcnN0IGVsZW1lbnQgbm9kZSAob3VycykgaWYgRk9SQ0VfQk9EWSBpcyBzZXQgKi9cbiAgICBpZiAoYm9keSAmJiBGT1JDRV9CT0RZKSB7XG4gICAgICBfZm9yY2VSZW1vdmUoYm9keS5maXJzdENoaWxkKTtcbiAgICB9XG4gICAgLyogR2V0IG5vZGUgaXRlcmF0b3IgKi9cbiAgICBjb25zdCBub2RlSXRlcmF0b3IgPSBfY3JlYXRlTm9kZUl0ZXJhdG9yKElOX1BMQUNFID8gZGlydHkgOiBib2R5KTtcbiAgICAvKiBOb3cgc3RhcnQgaXRlcmF0aW5nIG92ZXIgdGhlIGNyZWF0ZWQgZG9jdW1lbnQgKi9cbiAgICB3aGlsZSAoY3VycmVudE5vZGUgPSBub2RlSXRlcmF0b3IubmV4dE5vZGUoKSkge1xuICAgICAgLyogU2FuaXRpemUgdGFncyBhbmQgZWxlbWVudHMgKi9cbiAgICAgIF9zYW5pdGl6ZUVsZW1lbnRzKGN1cnJlbnROb2RlKTtcbiAgICAgIC8qIENoZWNrIGF0dHJpYnV0ZXMgbmV4dCAqL1xuICAgICAgX3Nhbml0aXplQXR0cmlidXRlcyhjdXJyZW50Tm9kZSk7XG4gICAgICAvKiBTaGFkb3cgRE9NIGRldGVjdGVkLCBzYW5pdGl6ZSBpdCAqL1xuICAgICAgaWYgKGN1cnJlbnROb2RlLmNvbnRlbnQgaW5zdGFuY2VvZiBEb2N1bWVudEZyYWdtZW50KSB7XG4gICAgICAgIF9zYW5pdGl6ZVNoYWRvd0RPTShjdXJyZW50Tm9kZS5jb250ZW50KTtcbiAgICAgIH1cbiAgICB9XG4gICAgLyogSWYgd2Ugc2FuaXRpemVkIGBkaXJ0eWAgaW4tcGxhY2UsIHJldHVybiBpdC4gKi9cbiAgICBpZiAoSU5fUExBQ0UpIHtcbiAgICAgIHJldHVybiBkaXJ0eTtcbiAgICB9XG4gICAgLyogUmV0dXJuIHNhbml0aXplZCBzdHJpbmcgb3IgRE9NICovXG4gICAgaWYgKFJFVFVSTl9ET00pIHtcbiAgICAgIGlmIChSRVRVUk5fRE9NX0ZSQUdNRU5UKSB7XG4gICAgICAgIHJldHVybk5vZGUgPSBjcmVhdGVEb2N1bWVudEZyYWdtZW50LmNhbGwoYm9keS5vd25lckRvY3VtZW50KTtcbiAgICAgICAgd2hpbGUgKGJvZHkuZmlyc3RDaGlsZCkge1xuICAgICAgICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSB1bmljb3JuL3ByZWZlci1kb20tbm9kZS1hcHBlbmRcbiAgICAgICAgICByZXR1cm5Ob2RlLmFwcGVuZENoaWxkKGJvZHkuZmlyc3RDaGlsZCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHJldHVybk5vZGUgPSBib2R5O1xuICAgICAgfVxuICAgICAgaWYgKEFMTE9XRURfQVRUUi5zaGFkb3dyb290IHx8IEFMTE9XRURfQVRUUi5zaGFkb3dyb290bW9kZSkge1xuICAgICAgICAvKlxuICAgICAgICAgIEFkb3B0Tm9kZSgpIGlzIG5vdCB1c2VkIGJlY2F1c2UgaW50ZXJuYWwgc3RhdGUgaXMgbm90IHJlc2V0XG4gICAgICAgICAgKGUuZy4gdGhlIHBhc3QgbmFtZXMgbWFwIG9mIGEgSFRNTEZvcm1FbGVtZW50KSwgdGhpcyBpcyBzYWZlXG4gICAgICAgICAgaW4gdGhlb3J5IGJ1dCB3ZSB3b3VsZCByYXRoZXIgbm90IHJpc2sgYW5vdGhlciBhdHRhY2sgdmVjdG9yLlxuICAgICAgICAgIFRoZSBzdGF0ZSB0aGF0IGlzIGNsb25lZCBieSBpbXBvcnROb2RlKCkgaXMgZXhwbGljaXRseSBkZWZpbmVkXG4gICAgICAgICAgYnkgdGhlIHNwZWNzLlxuICAgICAgICAqL1xuICAgICAgICByZXR1cm5Ob2RlID0gaW1wb3J0Tm9kZS5jYWxsKG9yaWdpbmFsRG9jdW1lbnQsIHJldHVybk5vZGUsIHRydWUpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHJldHVybk5vZGU7XG4gICAgfVxuICAgIGxldCBzZXJpYWxpemVkSFRNTCA9IFdIT0xFX0RPQ1VNRU5UID8gYm9keS5vdXRlckhUTUwgOiBib2R5LmlubmVySFRNTDtcbiAgICAvKiBTZXJpYWxpemUgZG9jdHlwZSBpZiBhbGxvd2VkICovXG4gICAgaWYgKFdIT0xFX0RPQ1VNRU5UICYmIEFMTE9XRURfVEFHU1snIWRvY3R5cGUnXSAmJiBib2R5Lm93bmVyRG9jdW1lbnQgJiYgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUgJiYgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSAmJiByZWdFeHBUZXN0KERPQ1RZUEVfTkFNRSwgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSkpIHtcbiAgICAgIHNlcmlhbGl6ZWRIVE1MID0gJzwhRE9DVFlQRSAnICsgYm9keS5vd25lckRvY3VtZW50LmRvY3R5cGUubmFtZSArICc+XFxuJyArIHNlcmlhbGl6ZWRIVE1MO1xuICAgIH1cbiAgICAvKiBTYW5pdGl6ZSBmaW5hbCBzdHJpbmcgdGVtcGxhdGUtc2FmZSAqL1xuICAgIGlmIChTQUZFX0ZPUl9URU1QTEFURVMpIHtcbiAgICAgIGFycmF5Rm9yRWFjaChbTVVTVEFDSEVfRVhQUiwgRVJCX0VYUFIsIFRNUExJVF9FWFBSXSwgZXhwciA9PiB7XG4gICAgICAgIHNlcmlhbGl6ZWRIVE1MID0gc3RyaW5nUmVwbGFjZShzZXJpYWxpemVkSFRNTCwgZXhwciwgJyAnKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICByZXR1cm4gdHJ1c3RlZFR5cGVzUG9saWN5ICYmIFJFVFVSTl9UUlVTVEVEX1RZUEUgPyB0cnVzdGVkVHlwZXNQb2xpY3kuY3JlYXRlSFRNTChzZXJpYWxpemVkSFRNTCkgOiBzZXJpYWxpemVkSFRNTDtcbiAgfTtcbiAgRE9NUHVyaWZ5LnNldENvbmZpZyA9IGZ1bmN0aW9uICgpIHtcbiAgICBsZXQgY2ZnID0gYXJndW1lbnRzLmxlbmd0aCA+IDAgJiYgYXJndW1lbnRzWzBdICE9PSB1bmRlZmluZWQgPyBhcmd1bWVudHNbMF0gOiB7fTtcbiAgICBfcGFyc2VDb25maWcoY2ZnKTtcbiAgICBTRVRfQ09ORklHID0gdHJ1ZTtcbiAgfTtcbiAgRE9NUHVyaWZ5LmNsZWFyQ29uZmlnID0gZnVuY3Rpb24gKCkge1xuICAgIENPTkZJRyA9IG51bGw7XG4gICAgU0VUX0NPTkZJRyA9IGZhbHNlO1xuICB9O1xuICBET01QdXJpZnkuaXNWYWxpZEF0dHJpYnV0ZSA9IGZ1bmN0aW9uICh0YWcsIGF0dHIsIHZhbHVlKSB7XG4gICAgLyogSW5pdGlhbGl6ZSBzaGFyZWQgY29uZmlnIHZhcnMgaWYgbmVjZXNzYXJ5LiAqL1xuICAgIGlmICghQ09ORklHKSB7XG4gICAgICBfcGFyc2VDb25maWcoe30pO1xuICAgIH1cbiAgICBjb25zdCBsY1RhZyA9IHRyYW5zZm9ybUNhc2VGdW5jKHRhZyk7XG4gICAgY29uc3QgbGNOYW1lID0gdHJhbnNmb3JtQ2FzZUZ1bmMoYXR0cik7XG4gICAgcmV0dXJuIF9pc1ZhbGlkQXR0cmlidXRlKGxjVGFnLCBsY05hbWUsIHZhbHVlKTtcbiAgfTtcbiAgRE9NUHVyaWZ5LmFkZEhvb2sgPSBmdW5jdGlvbiAoZW50cnlQb2ludCwgaG9va0Z1bmN0aW9uKSB7XG4gICAgaWYgKHR5cGVvZiBob29rRnVuY3Rpb24gIT09ICdmdW5jdGlvbicpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgYXJyYXlQdXNoKGhvb2tzW2VudHJ5UG9pbnRdLCBob29rRnVuY3Rpb24pO1xuICB9O1xuICBET01QdXJpZnkucmVtb3ZlSG9vayA9IGZ1bmN0aW9uIChlbnRyeVBvaW50LCBob29rRnVuY3Rpb24pIHtcbiAgICBpZiAoaG9va0Z1bmN0aW9uICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGNvbnN0IGluZGV4ID0gYXJyYXlMYXN0SW5kZXhPZihob29rc1tlbnRyeVBvaW50XSwgaG9va0Z1bmN0aW9uKTtcbiAgICAgIHJldHVybiBpbmRleCA9PT0gLTEgPyB1bmRlZmluZWQgOiBhcnJheVNwbGljZShob29rc1tlbnRyeVBvaW50XSwgaW5kZXgsIDEpWzBdO1xuICAgIH1cbiAgICByZXR1cm4gYXJyYXlQb3AoaG9va3NbZW50cnlQb2ludF0pO1xuICB9O1xuICBET01QdXJpZnkucmVtb3ZlSG9va3MgPSBmdW5jdGlvbiAoZW50cnlQb2ludCkge1xuICAgIGhvb2tzW2VudHJ5UG9pbnRdID0gW107XG4gIH07XG4gIERPTVB1cmlmeS5yZW1vdmVBbGxIb29rcyA9IGZ1bmN0aW9uICgpIHtcbiAgICBob29rcyA9IF9jcmVhdGVIb29rc01hcCgpO1xuICB9O1xuICByZXR1cm4gRE9NUHVyaWZ5O1xufVxudmFyIHB1cmlmeSA9IGNyZWF0ZURPTVB1cmlmeSgpO1xuXG5leHBvcnQgeyBwdXJpZnkgYXMgZGVmYXVsdCB9O1xuLy8jIHNvdXJjZU1hcHBpbmdVUkw9cHVyaWZ5LmVzLm1qcy5tYXBcbiIsImltcG9ydCB7IGNvbmZpZyB9IGZyb20gXCIuLi9jb25maWdcIjtcbmltcG9ydCB7IGdldEF1dGhTdGF0ZSB9IGZyb20gXCIuL2F1dGhcIjtcbmltcG9ydCBET01QdXJpZnkgZnJvbSBcImRvbXB1cmlmeVwiO1xuXG5pbnRlcmZhY2UgU25pcHBldCB7XG4gIGlkOiBzdHJpbmc7XG4gIHRyaWdnZXI6IHN0cmluZztcbiAgbGFiZWw6IHN0cmluZztcbiAgY29udGVudDogc3RyaW5nO1xuICBjYXRlZ29yeTogc3RyaW5nO1xuICB0eXBlOiBcInRleHRcIiB8IFwiY29kZVwiIHwgXCJ0ZW1wbGF0ZVwiIHwgXCJtZXNzYWdlXCI7XG4gIGlzRmF2b3JpdGU6IGJvb2xlYW47XG59XG5cbi8vIENvbnZlcnQgTW9uZ29EQiBzbmlwcGV0IHRvIGV4dGVuc2lvbiBmb3JtYXRcbmNvbnN0IGNvbnZlcnRUb0V4dGVuc2lvbkZvcm1hdCA9IChzbmlwcGV0OiBhbnkpOiBTbmlwcGV0ID0+IHtcbiAgLy8gTWFrZSBzdXJlIHdlIGFsd2F5cyBoYXZlIGEgbGFiZWwsIHVzaW5nIHRyaWdnZXIgYXMgZmFsbGJhY2tcbiAgY29uc3QgbGFiZWwgPSBzbmlwcGV0LmxhYmVsIHx8IHNuaXBwZXQudHJpZ2dlciB8fCBcIlwiO1xuXG4gIHJldHVybiB7XG4gICAgaWQ6IHNuaXBwZXQuX2lkLFxuICAgIHRyaWdnZXI6IHNuaXBwZXQudHJpZ2dlcixcbiAgICBsYWJlbCwgLy8gVXNlIHRoZSBwcm9jZXNzZWQgbGFiZWxcbiAgICBjb250ZW50OiBzbmlwcGV0LmNvbnRlbnQsXG4gICAgY2F0ZWdvcnk6IHNuaXBwZXQuY2F0ZWdvcnksXG4gICAgdHlwZTogc25pcHBldC50eXBlIHx8IFwidGV4dFwiLFxuICAgIGlzRmF2b3JpdGU6IHNuaXBwZXQuaXNGYXZvcml0ZSB8fCBmYWxzZSxcbiAgfTtcbn07XG5cbi8vIENvbnZlcnQgZXh0ZW5zaW9uIHNuaXBwZXQgdG8gTW9uZ29EQiBmb3JtYXRcbmNvbnN0IGNvbnZlcnRUb01vbmdvRm9ybWF0ID0gKHNuaXBwZXQ6IFNuaXBwZXQpID0+IHtcbiAgLy8gTWFrZSBzdXJlIHdlIGFsd2F5cyBoYXZlIGEgbGFiZWwsIHVzaW5nIHRyaWdnZXIgYXMgZmFsbGJhY2tcbiAgY29uc3QgbGFiZWwgPSBzbmlwcGV0LmxhYmVsIHx8IHNuaXBwZXQudHJpZ2dlcjtcblxuICByZXR1cm4ge1xuICAgIF9pZDogc25pcHBldC5pZCxcbiAgICB0cmlnZ2VyOiBzbmlwcGV0LnRyaWdnZXIsXG4gICAgbGFiZWwsIC8vIFVzZSB0aGUgcHJvY2Vzc2VkIGxhYmVsXG4gICAgY29udGVudDogc25pcHBldC5jb250ZW50LFxuICAgIGNhdGVnb3J5OiBzbmlwcGV0LmNhdGVnb3J5LFxuICAgIHR5cGU6IHNuaXBwZXQudHlwZSxcbiAgICBpc0Zhdm9yaXRlOiBzbmlwcGV0LmlzRmF2b3JpdGUsXG4gIH07XG59O1xuXG5leHBvcnQgY29uc3Qgc25pcHBldFNlcnZpY2UgPSB7XG4gIC8vIEZldGNoIGFsbCBzbmlwcGV0cyBmcm9tIHRoZSBiYWNrZW5kXG4gIGFzeW5jIGZldGNoU25pcHBldHMoKTogUHJvbWlzZTxTbmlwcGV0W10+IHtcbiAgICBjb25zdCBNQVhfUkVUUklFUyA9IDM7XG4gICAgY29uc3QgUkVUUllfREVMQVkgPSAxMDAwOyAvLyAxIHNlY29uZFxuICAgIGxldCByZXRyaWVzID0gMDtcblxuICAgIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGF1dGhTdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuICAgICAgICBpZiAoIWF1dGhTdGF0ZS50b2tlbikge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcIk5vIGF1dGggdG9rZW4gYXZhaWxhYmxlXCIpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gRmV0Y2hpbmcgc25pcHBldHMgZnJvbSBzZXJ2ZXIgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSkuLi5gXG4gICAgICAgICk7XG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBoZWFkZXJzOiB7XG4gICAgICAgICAgICBBdXRob3JpemF0aW9uOiBgQmVhcmVyICR7YXV0aFN0YXRlLnRva2VufWAsXG4gICAgICAgICAgICBcIkNhY2hlLUNvbnRyb2xcIjogXCJuby1jYWNoZSwgbm8tc3RvcmVcIixcbiAgICAgICAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQWNjZXB0OiBcImFwcGxpY2F0aW9uL2pzb25cIixcbiAgICAgICAgICB9LFxuICAgICAgICAgIGNyZWRlbnRpYWxzOiBcImluY2x1ZGVcIixcbiAgICAgICAgICBjYWNoZTogXCJuby1zdG9yZVwiLFxuICAgICAgICAgIG1vZGU6IFwiY29yc1wiLFxuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBGYWlsZWQgdG8gZmV0Y2ggc25pcHBldHM6ICR7cmVzcG9uc2Uuc3RhdHVzVGV4dH1gKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHNuaXBwZXRzID0gYXdhaXQgcmVzcG9uc2UuanNvbigpO1xuICAgICAgICBjb25zdCBleHRlbnNpb25TbmlwcGV0cyA9IHNuaXBwZXRzLm1hcChjb252ZXJ0VG9FeHRlbnNpb25Gb3JtYXQpO1xuXG4gICAgICAgIC8vIFVwZGF0ZSBjaHJvbWUuc3RvcmFnZS5sb2NhbCB3aXRoIHRoZSBsYXRlc3Qgc25pcHBldHNcbiAgICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KHsgc25pcHBldHM6IGV4dGVuc2lvblNuaXBwZXRzIH0pO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBcIltMb2FkRmFzdF0gU25pcHBldHMgZmV0Y2hlZCBhbmQgc3RvcmVkIHN1Y2Nlc3NmdWxseTpcIixcbiAgICAgICAgICBleHRlbnNpb25TbmlwcGV0cy5sZW5ndGhcbiAgICAgICAgKTtcblxuICAgICAgICByZXR1cm4gZXh0ZW5zaW9uU25pcHBldHM7XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICByZXRyaWVzKys7XG4gICAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgICAgYFtMb2FkRmFzdF0gRXJyb3IgZmV0Y2hpbmcgc25pcHBldHMgKGF0dGVtcHQgJHtyZXRyaWVzfS8ke01BWF9SRVRSSUVTfSk6YCxcbiAgICAgICAgICBlcnJvclxuICAgICAgICApO1xuXG4gICAgICAgIC8vIExvZyBkZXRhaWxlZCBuZXR3b3JrIGVycm9yIGluZm9ybWF0aW9uXG4gICAgICAgIGlmIChlcnJvciBpbnN0YW5jZW9mIFR5cGVFcnJvciAmJiBlcnJvci5tZXNzYWdlID09PSBcIkZhaWxlZCB0byBmZXRjaFwiKSB7XG4gICAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgICBcIltMb2FkRmFzdF0gTmV0d29yayBlcnJvciB3aGVuIGZldGNoaW5nIHNuaXBwZXRzIC0gdGhpcyBjb3VsZCBiZSBkdWUgdG86XCJcbiAgICAgICAgICApO1xuICAgICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgICAgXCItIENPUlMgaXNzdWVzOiBUaGUgc2VydmVyIG1heSBub3QgYWxsb3cgcmVxdWVzdHMgZnJvbSB0aGUgZXh0ZW5zaW9uXCJcbiAgICAgICAgICApO1xuICAgICAgICAgIGNvbnNvbGUubG9nKFxuICAgICAgICAgICAgXCItIENsb3VkZmxhcmUgYmxvY2tpbmc6IFNlY3VyaXR5IHJ1bGVzIG1heSBiZSBibG9ja2luZyB0aGUgcmVxdWVzdFwiXG4gICAgICAgICAgKTtcbiAgICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICAgIFwiLSBTZXJ2ZXIgdW5yZWFjaGFibGU6IFRoZSBzZXJ2ZXIgbWlnaHQgYmUgZG93biBvciBETlMgaXNzdWVzXCJcbiAgICAgICAgICApO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSWYgd2UndmUgcmVhY2hlZCBtYXggcmV0cmllcywgdXNlIGxvY2FsIHNuaXBwZXRzXG4gICAgICAgIGlmIChyZXRyaWVzID49IE1BWF9SRVRSSUVTKSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBNYXhpbXVtIHJldHJ5IGF0dGVtcHRzIHJlYWNoZWQgZm9yIGZldGNoaW5nIHNuaXBwZXRzXCJcbiAgICAgICAgICApO1xuXG4gICAgICAgICAgLy8gUmV0dXJuIGFueSBsb2NhbCBzbmlwcGV0cyBhcyBmYWxsYmFja1xuICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICBjb25zdCB7IHNuaXBwZXRzID0gW10gfSA9IGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcbiAgICAgICAgICAgICAgXCJzbmlwcGV0c1wiXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBVc2luZyBsb2NhbCBzbmlwcGV0cyBhcyBmYWxsYmFjazpcIixcbiAgICAgICAgICAgICAgc25pcHBldHMubGVuZ3RoXG4gICAgICAgICAgICApO1xuICAgICAgICAgICAgcmV0dXJuIHNuaXBwZXRzO1xuICAgICAgICAgIH0gY2F0Y2ggKHN0b3JhZ2VFcnJvcikge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICAgICAgXCJbTG9hZEZhc3RdIEZhaWxlZCB0byBnZXQgbG9jYWwgc25pcHBldHM6XCIsXG4gICAgICAgICAgICAgIHN0b3JhZ2VFcnJvclxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHJldHVybiBbXTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBXYWl0IGJlZm9yZSByZXRyeWluZyB3aXRoIGV4cG9uZW50aWFsIGJhY2tvZmZcbiAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+XG4gICAgICAgICAgc2V0VGltZW91dChyZXNvbHZlLCBSRVRSWV9ERUxBWSAqIE1hdGgucG93KDIsIHJldHJpZXMgLSAxKSlcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUaGlzIHNob3VsZCBuZXZlciBiZSByZWFjaGVkIGJ1dCBUeXBlU2NyaXB0IG5lZWRzIGEgcmV0dXJuXG4gICAgcmV0dXJuIFtdO1xuICB9LFxuXG4gIC8vIENyZWF0ZSBhIG5ldyBzbmlwcGV0XG4gIGFzeW5jIGNyZWF0ZVNuaXBwZXQoc25pcHBldERhdGE6IE9taXQ8U25pcHBldCwgXCJpZFwiPik6IFByb21pc2U8U25pcHBldD4ge1xuICAgIGNvbnN0IE1BWF9SRVRSSUVTID0gMztcbiAgICBjb25zdCBSRVRSWV9ERUxBWSA9IDEwMDA7XG4gICAgbGV0IHJldHJpZXMgPSAwO1xuXG4gICAgd2hpbGUgKHJldHJpZXMgPCBNQVhfUkVUUklFUykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgYXV0aFN0YXRlID0gYXdhaXQgZ2V0QXV0aFN0YXRlKCk7XG4gICAgICAgIGlmICghYXV0aFN0YXRlLnRva2VuKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTm8gYXV0aCB0b2tlbiBhdmFpbGFibGVcIik7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBgW0xvYWRGYXN0XSBDcmVhdGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pLi4uYFxuICAgICAgICApO1xuXG4gICAgICAgIC8vIENyZWF0ZSBzbmlwcGV0IGluIHRoZSBiYWNrZW5kXG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBtZXRob2Q6IFwiUE9TVFwiLFxuICAgICAgICAgIGhlYWRlcnM6IHtcbiAgICAgICAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQXV0aG9yaXphdGlvbjogYEJlYXJlciAke2F1dGhTdGF0ZS50b2tlbn1gLFxuICAgICAgICAgICAgXCJDYWNoZS1Db250cm9sXCI6IFwibm8tY2FjaGUsIG5vLXN0b3JlXCIsXG4gICAgICAgICAgfSxcbiAgICAgICAgICBjcmVkZW50aWFsczogXCJpbmNsdWRlXCIsXG4gICAgICAgICAgY2FjaGU6IFwibm8tc3RvcmVcIixcbiAgICAgICAgICBtb2RlOiBcImNvcnNcIixcbiAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XG4gICAgICAgICAgICAuLi5zbmlwcGV0RGF0YSxcbiAgICAgICAgICAgIGNvbnRlbnQ6IERPTVB1cmlmeS5zYW5pdGl6ZShzbmlwcGV0RGF0YS5jb250ZW50KSxcbiAgICAgICAgICB9KSxcbiAgICAgICAgfSk7XG5cbiAgICAgICAgaWYgKCFyZXNwb25zZS5vaykge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihgRmFpbGVkIHRvIGNyZWF0ZSBzbmlwcGV0OiAke3Jlc3BvbnNlLnN0YXR1c1RleHR9YCk7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBjcmVhdGVkU25pcHBldCA9IGF3YWl0IHJlc3BvbnNlLmpzb24oKTtcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uU25pcHBldCA9IGNvbnZlcnRUb0V4dGVuc2lvbkZvcm1hdChjcmVhdGVkU25pcHBldCk7XG5cbiAgICAgICAgLy8gVXBkYXRlIGNocm9tZS5zdG9yYWdlLmxvY2FsIHdpdGggdGhlIG5ldyBzbmlwcGV0XG4gICAgICAgIGNvbnN0IHsgc25pcHBldHMgPSBbXSB9ID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFwic25pcHBldHNcIik7XG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7XG4gICAgICAgICAgc25pcHBldHM6IFsuLi5zbmlwcGV0cywgZXh0ZW5zaW9uU25pcHBldF0sXG4gICAgICAgIH0pO1xuXG4gICAgICAgIHJldHVybiBleHRlbnNpb25TbmlwcGV0O1xuICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICBgW0xvYWRGYXN0XSBFcnJvciBjcmVhdGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pOmAsXG4gICAgICAgICAgZXJyb3JcbiAgICAgICAgKTtcblxuICAgICAgICBpZiAocmV0cmllcyA8IE1BWF9SRVRSSUVTIC0gMSkge1xuICAgICAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlKSA9PiBzZXRUaW1lb3V0KHJlc29sdmUsIFJFVFJZX0RFTEFZKSk7XG4gICAgICAgICAgcmV0cmllcysrO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRocm93IGVycm9yO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVGhpcyBsaW5lIHNob3VsZCBuZXZlciBiZSByZWFjaGVkIGR1ZSB0byB0aGUgdGhyb3cgaW4gdGhlIGNhdGNoIGJsb2NrXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiRmFpbGVkIHRvIGNyZWF0ZSBzbmlwcGV0IGFmdGVyIG1heGltdW0gcmV0cmllc1wiKTtcbiAgfSxcblxuICAvLyBVcGRhdGUgYW4gZXhpc3Rpbmcgc25pcHBldFxuICBhc3luYyB1cGRhdGVTbmlwcGV0KHNuaXBwZXQ6IFNuaXBwZXQpOiBQcm9taXNlPFNuaXBwZXQ+IHtcbiAgICBjb25zdCBNQVhfUkVUUklFUyA9IDM7XG4gICAgY29uc3QgUkVUUllfREVMQVkgPSAxMDAwO1xuICAgIGxldCByZXRyaWVzID0gMDtcblxuICAgIHdoaWxlIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IGF1dGhTdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuICAgICAgICBpZiAoIWF1dGhTdGF0ZS50b2tlbikge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcIk5vIGF1dGggdG9rZW4gYXZhaWxhYmxlXCIpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gVXBkYXRpbmcgc25pcHBldCAoYXR0ZW1wdCAke1xuICAgICAgICAgICAgcmV0cmllcyArIDFcbiAgICAgICAgICB9LyR7TUFYX1JFVFJJRVN9KS4uLmBcbiAgICAgICAgKTtcblxuICAgICAgICAvLyBDcmVhdGUgYSBmcmVzaCBvYmplY3QgdG8gYXZvaWQgYW55IHJlZmVyZW5jZSBpc3N1ZXNcbiAgICAgICAgY29uc3QgbW9uZ29TbmlwcGV0ID0ge1xuICAgICAgICAgIF9pZDogc25pcHBldC5pZCxcbiAgICAgICAgICB0cmlnZ2VyOiBzbmlwcGV0LnRyaWdnZXIsXG4gICAgICAgICAgbGFiZWw6IHNuaXBwZXQubGFiZWwsIC8vIEVuc3VyZSBsYWJlbCBpcyBpbmNsdWRlZFxuICAgICAgICAgIGNvbnRlbnQ6IERPTVB1cmlmeS5zYW5pdGl6ZShzbmlwcGV0LmNvbnRlbnQpLFxuICAgICAgICAgIGNhdGVnb3J5OiBzbmlwcGV0LmNhdGVnb3J5LFxuICAgICAgICAgIHR5cGU6IHNuaXBwZXQudHlwZSxcbiAgICAgICAgICBpc0Zhdm9yaXRlOiBzbmlwcGV0LmlzRmF2b3JpdGUsXG4gICAgICAgIH07XG5cbiAgICAgICAgLy8gQWN0dWFsIHVwZGF0ZSByZXF1ZXN0XG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goYCR7Y29uZmlnLmJhc2VVcmx9L2FwaS9zbmlwcGV0c2AsIHtcbiAgICAgICAgICBtZXRob2Q6IFwiUFVUXCIsXG4gICAgICAgICAgaGVhZGVyczoge1xuICAgICAgICAgICAgXCJDb250ZW50LVR5cGVcIjogXCJhcHBsaWNhdGlvbi9qc29uXCIsXG4gICAgICAgICAgICBBY2NlcHQ6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQXV0aG9yaXphdGlvbjogYEJlYXJlciAke2F1dGhTdGF0ZS50b2tlbn1gLFxuICAgICAgICAgICAgXCJDYWNoZS1Db250cm9sXCI6IFwibm8tY2FjaGUsIG5vLXN0b3JlXCIsXG4gICAgICAgICAgfSxcbiAgICAgICAgICBjcmVkZW50aWFsczogXCJpbmNsdWRlXCIsXG4gICAgICAgICAgY2FjaGU6IFwibm8tc3RvcmVcIixcbiAgICAgICAgICBtb2RlOiBcImNvcnNcIixcbiAgICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeShtb25nb1NuaXBwZXQpLFxuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBGYWlsZWQgdG8gdXBkYXRlIHNuaXBwZXQ6ICR7cmVzcG9uc2Uuc3RhdHVzVGV4dH1gKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHVwZGF0ZWRTbmlwcGV0ID0gYXdhaXQgcmVzcG9uc2UuanNvbigpO1xuXG4gICAgICAgIC8vIEZvcmNlIGxhYmVsIHRvIGJlIHByZXNlbnQgaW4gdGhlIGV4dGVuc2lvbiBmb3JtYXRcbiAgICAgICAgY29uc3QgZXh0ZW5zaW9uU25pcHBldCA9IHtcbiAgICAgICAgICAuLi5jb252ZXJ0VG9FeHRlbnNpb25Gb3JtYXQodXBkYXRlZFNuaXBwZXQpLFxuICAgICAgICAgIGxhYmVsOiB1cGRhdGVkU25pcHBldC5sYWJlbCB8fCB1cGRhdGVkU25pcHBldC50cmlnZ2VyLCAvLyBFbnN1cmUgbGFiZWwgaXMgbmV2ZXIgZW1wdHlcbiAgICAgICAgfTtcblxuICAgICAgICAvLyBVcGRhdGUgY2hyb21lLnN0b3JhZ2UubG9jYWwgd2l0aCB0aGUgdXBkYXRlZCBzbmlwcGV0XG4gICAgICAgIGNvbnN0IHsgc25pcHBldHMgPSBbXSB9ID0gYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFwic25pcHBldHNcIik7XG5cbiAgICAgICAgLy8gQ3JlYXRlIGEgY29tcGxldGVseSBuZXcgYXJyYXkgZm9yIHRoZSB1cGRhdGVkIHNuaXBwZXRzIHRvIGF2b2lkIHJlZmVyZW5jZSBpc3N1ZXNcbiAgICAgICAgY29uc3QgdXBkYXRlZFNuaXBwZXRzID0gc25pcHBldHMubWFwKChzOiBTbmlwcGV0KSA9PiB7XG4gICAgICAgICAgaWYgKHMuaWQgPT09IGV4dGVuc2lvblNuaXBwZXQuaWQpIHtcbiAgICAgICAgICAgIHJldHVybiB7IC4uLmV4dGVuc2lvblNuaXBwZXQgfTsgLy8gQ3JlYXRlIGEgbmV3IG9iamVjdCB0byBhdm9pZCByZWZlcmVuY2UgaXNzdWVzXG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiB7IC4uLnMgfTsgLy8gQ3JlYXRlIG5ldyBvYmplY3QgZm9yIGFsbCBpdGVtcyB0byBhdm9pZCByZWZlcmVuY2UgaXNzdWVzXG4gICAgICAgIH0pO1xuXG4gICAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiB1cGRhdGVkU25pcHBldHMgfSk7XG5cbiAgICAgICAgcmV0dXJuIGV4dGVuc2lvblNuaXBwZXQ7XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICBjb25zb2xlLmVycm9yKFxuICAgICAgICAgIGBbTG9hZEZhc3RdIEVycm9yIHVwZGF0aW5nIHNuaXBwZXQgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSk6YCxcbiAgICAgICAgICBlcnJvclxuICAgICAgICApO1xuXG4gICAgICAgIGlmIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMgLSAxKSB7XG4gICAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgUkVUUllfREVMQVkpKTtcbiAgICAgICAgICByZXRyaWVzKys7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhyb3cgZXJyb3I7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUaGlzIGxpbmUgc2hvdWxkIG5ldmVyIGJlIHJlYWNoZWQgZHVlIHRvIHRoZSB0aHJvdyBpbiB0aGUgY2F0Y2ggYmxvY2tcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJGYWlsZWQgdG8gdXBkYXRlIHNuaXBwZXQgYWZ0ZXIgbWF4aW11bSByZXRyaWVzXCIpO1xuICB9LFxuXG4gIC8vIERlbGV0ZSBhIHNuaXBwZXRcbiAgYXN5bmMgZGVsZXRlU25pcHBldChpZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgTUFYX1JFVFJJRVMgPSAzO1xuICAgIGNvbnN0IFJFVFJZX0RFTEFZID0gMTAwMDtcbiAgICBsZXQgcmV0cmllcyA9IDA7XG5cbiAgICB3aGlsZSAocmV0cmllcyA8IE1BWF9SRVRSSUVTKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBhdXRoU3RhdGUgPSBhd2FpdCBnZXRBdXRoU3RhdGUoKTtcbiAgICAgICAgaWYgKCFhdXRoU3RhdGUudG9rZW4pIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBObyBhdXRoIHRva2VuIGF2YWlsYWJsZSBmb3IgZGVsZXRpb25cIik7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiTm8gYXV0aCB0b2tlbiBhdmFpbGFibGVcIik7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBgW0xvYWRGYXN0XSBEZWxldGluZyBzbmlwcGV0IChhdHRlbXB0ICR7XG4gICAgICAgICAgICByZXRyaWVzICsgMVxuICAgICAgICAgIH0vJHtNQVhfUkVUUklFU30pOiAke2lkfWBcbiAgICAgICAgKTtcblxuICAgICAgICAvLyBVc2UgdGhlIHNhbWUgZW5kcG9pbnQgcGF0dGVybiBhcyB1cGRhdGVTbmlwcGV0XG4gICAgICAgIGNvbnN0IGRlbGV0ZVVybCA9IGAke2NvbmZpZy5iYXNlVXJsfS9hcGkvc25pcHBldHNgO1xuICAgICAgICBjb25zb2xlLmxvZyhgW0xvYWRGYXN0XSBEZWxldGUgVVJMOiAke2RlbGV0ZVVybH1gKTtcblxuICAgICAgICAvLyBTZW5kIHRoZSBpZCBpbiB0aGUgYm9keSBpbiB0aGUgZm9ybWF0IGV4cGVjdGVkIGJ5IHRoZSBiYWNrZW5kXG4gICAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2goZGVsZXRlVXJsLCB7XG4gICAgICAgICAgbWV0aG9kOiBcIkRFTEVURVwiLFxuICAgICAgICAgIGhlYWRlcnM6IHtcbiAgICAgICAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24vanNvblwiLFxuICAgICAgICAgICAgQWNjZXB0OiBcImFwcGxpY2F0aW9uL2pzb25cIixcbiAgICAgICAgICAgIEF1dGhvcml6YXRpb246IGBCZWFyZXIgJHthdXRoU3RhdGUudG9rZW59YCxcbiAgICAgICAgICAgIFwiQ2FjaGUtQ29udHJvbFwiOiBcIm5vLWNhY2hlLCBuby1zdG9yZVwiLFxuICAgICAgICAgIH0sXG4gICAgICAgICAgY3JlZGVudGlhbHM6IFwiaW5jbHVkZVwiLFxuICAgICAgICAgIGNhY2hlOiBcIm5vLXN0b3JlXCIsXG4gICAgICAgICAgbW9kZTogXCJjb3JzXCIsXG4gICAgICAgICAgYm9keTogSlNPTi5zdHJpbmdpZnkoeyBpZDogaWQgfSksIC8vIFVzZSB7IGlkOiBpZCB9IGZvcm1hdCBleHBlY3RlZCBieSB0aGUgYmFja2VuZFxuICAgICAgICB9KTtcblxuICAgICAgICBjb25zb2xlLmxvZyhgW0xvYWRGYXN0XSBEZWxldGUgcmVzcG9uc2Ugc3RhdHVzOiAke3Jlc3BvbnNlLnN0YXR1c31gKTtcblxuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XG4gICAgICAgICAgY29uc3QgZXJyb3JUZXh0ID0gYXdhaXQgcmVzcG9uc2UudGV4dCgpO1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoYFtMb2FkRmFzdF0gU2VydmVyIGVycm9yIHJlc3BvbnNlOiAke2Vycm9yVGV4dH1gKTtcbiAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICAgICAgICBgRmFpbGVkIHRvIGRlbGV0ZSBzbmlwcGV0OiAke3Jlc3BvbnNlLnN0YXR1c1RleHR9IC0gJHtlcnJvclRleHR9YFxuICAgICAgICAgICk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVcGRhdGUgY2hyb21lLnN0b3JhZ2UubG9jYWwgYnkgcmVtb3ZpbmcgdGhlIGRlbGV0ZWQgc25pcHBldFxuICAgICAgICBjb25zdCB7IHNuaXBwZXRzID0gW10gfSA9IGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcInNuaXBwZXRzXCIpO1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBgW0xvYWRGYXN0XSBVcGRhdGluZyBsb2NhbCBzdG9yYWdlIGFmdGVyIGRlbGV0aW9uLiBCZWZvcmU6ICR7c25pcHBldHMubGVuZ3RofSBzbmlwcGV0c2BcbiAgICAgICAgKTtcblxuICAgICAgICBjb25zdCB1cGRhdGVkU25pcHBldHMgPSBzbmlwcGV0cy5maWx0ZXIoXG4gICAgICAgICAgKHNuaXBwZXQ6IFNuaXBwZXQpID0+IHNuaXBwZXQuaWQgIT09IGlkXG4gICAgICAgICk7XG5cbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgYFtMb2FkRmFzdF0gQWZ0ZXIgZmlsdGVyaW5nOiAke3VwZGF0ZWRTbmlwcGV0cy5sZW5ndGh9IHNuaXBwZXRzYFxuICAgICAgICApO1xuICAgICAgICBhd2FpdCBjaHJvbWUuc3RvcmFnZS5sb2NhbC5zZXQoeyBzbmlwcGV0czogdXBkYXRlZFNuaXBwZXRzIH0pO1xuICAgICAgICBjb25zb2xlLmxvZyhgW0xvYWRGYXN0XSBMb2NhbCBzdG9yYWdlIHVwZGF0ZWQgYWZ0ZXIgZGVsZXRpb25gKTtcblxuICAgICAgICByZXR1cm47XG4gICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICBjb25zb2xlLmVycm9yKFxuICAgICAgICAgIGBbTG9hZEZhc3RdIEVycm9yIGRlbGV0aW5nIHNuaXBwZXQgKGF0dGVtcHQgJHtcbiAgICAgICAgICAgIHJldHJpZXMgKyAxXG4gICAgICAgICAgfS8ke01BWF9SRVRSSUVTfSk6YCxcbiAgICAgICAgICBlcnJvclxuICAgICAgICApO1xuXG4gICAgICAgIGlmIChyZXRyaWVzIDwgTUFYX1JFVFJJRVMgLSAxKSB7XG4gICAgICAgICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHNldFRpbWVvdXQocmVzb2x2ZSwgUkVUUllfREVMQVkpKTtcbiAgICAgICAgICByZXRyaWVzKys7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhyb3cgZXJyb3I7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBUaGlzIGxpbmUgc2hvdWxkIG5ldmVyIGJlIHJlYWNoZWQgZHVlIHRvIHRoZSB0aHJvdyBpbiB0aGUgY2F0Y2ggYmxvY2tcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJGYWlsZWQgdG8gZGVsZXRlIHNuaXBwZXQgYWZ0ZXIgbWF4aW11bSByZXRyaWVzXCIpO1xuICB9LFxuXG4gIC8vIFN5bmMgc25pcHBldHMgYmV0d2VlbiBiYWNrZW5kIGFuZCBsb2NhbCBzdG9yYWdlXG4gIGFzeW5jIHN5bmNTbmlwcGV0cygpOiBQcm9taXNlPFNuaXBwZXRbXT4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBGZXRjaCBzbmlwcGV0cyBmcm9tIGJhY2tlbmRcbiAgICAgIGNvbnN0IGJhY2tlbmRTbmlwcGV0cyA9IGF3YWl0IHRoaXMuZmV0Y2hTbmlwcGV0cygpO1xuXG4gICAgICAvLyBHZXQgbG9jYWwgc25pcHBldHMgZnJvbSBjaHJvbWUuc3RvcmFnZS5sb2NhbFxuICAgICAgY29uc3QgeyBzbmlwcGV0czogbG9jYWxTbmlwcGV0cyA9IFtdIH0gPSBhd2FpdCBjaHJvbWUuc3RvcmFnZS5sb2NhbC5nZXQoXG4gICAgICAgIFwic25pcHBldHNcIlxuICAgICAgKTtcblxuICAgICAgLy8gVXBkYXRlIGNocm9tZS5zdG9yYWdlLmxvY2FsIHdpdGggdGhlIGxhdGVzdCBzbmlwcGV0c1xuICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuc2V0KHsgc25pcHBldHM6IGJhY2tlbmRTbmlwcGV0cyB9KTtcblxuICAgICAgcmV0dXJuIGJhY2tlbmRTbmlwcGV0cztcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3Igc3luY2luZyBzbmlwcGV0czpcIiwgZXJyb3IpO1xuICAgICAgcmV0dXJuIFtdO1xuICAgIH1cbiAgfSxcblxuICAvLyBHZXQgc25pcHBldHMgZm9yIGV4dGVuc2lvblxuICBhc3luYyBnZXRTbmlwcGV0cygpOiBQcm9taXNlPFNuaXBwZXRbXT4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB7IHNuaXBwZXRzID0gW10gfSA9IGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLmdldChcInNuaXBwZXRzXCIpO1xuICAgICAgcmV0dXJuIHNuaXBwZXRzO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBFcnJvciBnZXR0aW5nIHNuaXBwZXRzOlwiLCBlcnJvcik7XG4gICAgICByZXR1cm4gW107XG4gICAgfVxuICB9LFxuXG4gIC8vIE1lcmdlIHNuaXBwZXRzIGZyb20gYmFja2VuZCBhbmQgZXh0ZW5zaW9uXG4gIGFzeW5jIG1lcmdlU25pcHBldHMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIEdldCBiYWNrZW5kIHNuaXBwZXRzXG4gICAgICBjb25zdCBiYWNrZW5kU25pcHBldHMgPSBhd2FpdCB0aGlzLmZldGNoU25pcHBldHMoKTtcblxuICAgICAgLy8gR2V0IGV4dGVuc2lvbiBzbmlwcGV0c1xuICAgICAgY29uc3QgeyBzbmlwcGV0czogZXh0ZW5zaW9uU25pcHBldHMgPSBbXSB9ID1cbiAgICAgICAgYXdhaXQgY2hyb21lLnN0b3JhZ2UubG9jYWwuZ2V0KFwic25pcHBldHNcIik7XG5cbiAgICAgIC8vIFVwZGF0ZSBjaHJvbWUuc3RvcmFnZS5sb2NhbCB3aXRoIHRoZSBtZXJnZWQgc25pcHBldHNcbiAgICAgIGF3YWl0IGNocm9tZS5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiBiYWNrZW5kU25pcHBldHMgfSk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIG1lcmdpbmcgc25pcHBldHM6XCIsIGVycm9yKTtcbiAgICB9XG4gIH0sXG59O1xuIiwiaW1wb3J0IHsgY29uZmlnIH0gZnJvbSBcIi4uL3NyYy9jb25maWdcIjtcbmltcG9ydCB7XG4gIGF1dGhlbnRpY2F0ZUV4dGVuc2lvbixcbiAgY2hlY2tBdXRoU3RhdHVzLFxuICB2ZXJpZnlUb2tlbixcbiAgZ2V0QXV0aFN0YXRlLFxufSBmcm9tIFwiLi4vc3JjL2xpYi9hdXRoXCI7XG5pbXBvcnQgeyBzbmlwcGV0U2VydmljZSB9IGZyb20gXCIuLi9zcmMvbGliL3NuaXBwZXRTZXJ2aWNlXCI7XG4vLyBJbXBvcnQgYnV0IGRvbid0IHVzZSB0aGUgbG9nZ2VyIGludGVncmF0aW9uXG5pbXBvcnQgeyBpbnRlZ3JhdGVMb2dnZXIgfSBmcm9tIFwiLi4vc3JjL2xpYi9sb2dnZXJJbnRlZ3JhdGlvblwiO1xuXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVCYWNrZ3JvdW5kKCgpID0+IHtcbiAgLy8gVGhpcyBpcyBub3cgYSBuby1vcCBmdW5jdGlvblxuICBpbnRlZ3JhdGVMb2dnZXIoKTtcblxuICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gQmFja2dyb3VuZCBzY3JpcHQgc3RhcnRpbmcuLi5cIik7XG4gIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBEZWJ1ZyBtb2RlOlwiLCBjb25maWcuZGVidWcpO1xuXG4gIC8vIEFkZCBhIGZ1bmN0aW9uIHRvIHJldHJ5IGF1dGhlbnRpY2F0aW9uIHdpdGggZXhwb25lbnRpYWwgYmFja29mZlxuICBjb25zdCBhdXRoZW50aWNhdGVXaXRoUmV0cnkgPSBhc3luYyAoXG4gICAgc2hvdWxkT3BlblNldHRpbmdzOiBib29sZWFuID0gZmFsc2VcbiAgKTogUHJvbWlzZTxib29sZWFuPiA9PiB7XG4gICAgY29uc3QgTUFYX1JFVFJJRVMgPSAzO1xuICAgIGNvbnN0IEJBU0VfREVMQVkgPSAyMDAwOyAvLyAyIHNlY29uZHNcbiAgICBsZXQgcmV0cmllcyA9IDA7XG5cbiAgICB3aGlsZSAocmV0cmllcyA8IE1BWF9SRVRSSUVTKSB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICBgW0xvYWRGYXN0XSBBdXRoZW50aWNhdGluZyAoYXR0ZW1wdCAke3JldHJpZXMgKyAxfS8ke01BWF9SRVRSSUVTfSkuLi5gXG4gICAgICAgICk7XG4gICAgICAgIGNvbnN0IGlzQXV0aGVudGljYXRlZCA9IGF3YWl0IGF1dGhlbnRpY2F0ZUV4dGVuc2lvbihzaG91bGRPcGVuU2V0dGluZ3MpO1xuICAgICAgICByZXR1cm4gaXNBdXRoZW50aWNhdGVkO1xuICAgICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgICAgcmV0cmllcysrO1xuICAgICAgICBjb25zdCBkZWxheSA9IEJBU0VfREVMQVkgKiBNYXRoLnBvdygyLCByZXRyaWVzIC0gMSk7IC8vIEV4cG9uZW50aWFsIGJhY2tvZmZcbiAgICAgICAgY29uc29sZS5lcnJvcihcbiAgICAgICAgICBgW0xvYWRGYXN0XSBBdXRoZW50aWNhdGlvbiBhdHRlbXB0ICR7cmV0cmllc30gZmFpbGVkOmAsXG4gICAgICAgICAgZXJyb3JcbiAgICAgICAgKTtcblxuICAgICAgICBpZiAocmV0cmllcyA+PSBNQVhfUkVUUklFUykge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEFsbCBhdXRoZW50aWNhdGlvbiBhdHRlbXB0cyBmYWlsZWRcIik7XG4gICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc29sZS5sb2coYFtMb2FkRmFzdF0gUmV0cnlpbmcgaW4gJHtkZWxheX1tcy4uLmApO1xuICAgICAgICBhd2FpdCBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCBkZWxheSkpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBmYWxzZTtcbiAgfTtcblxuICAvLyBJbml0aWFsaXplIGF1dGhlbnRpY2F0aW9uIG9uIHN0YXJ0dXAgLSBkb24ndCBvcGVuIHNldHRpbmdzIHBhZ2VcbiAgYXV0aGVudGljYXRlV2l0aFJldHJ5KGZhbHNlKVxuICAgIC50aGVuKGFzeW5jIChpc0F1dGhlbnRpY2F0ZWQpID0+IHtcbiAgICAgIGlmIChpc0F1dGhlbnRpY2F0ZWQpIHtcbiAgICAgICAgLy8gQWZ0ZXIgc3VjY2Vzc2Z1bCBhdXRoZW50aWNhdGlvbiwgc3luYyBzbmlwcGV0c1xuICAgICAgICB0cnkge1xuICAgICAgICAgIGF3YWl0IHNuaXBwZXRTZXJ2aWNlLnN5bmNTbmlwcGV0cygpO1xuICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEluaXRpYWwgc3luYyBmYWlsZWQ6XCIsIGVycm9yKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gSWYgYXV0aGVudGljYXRpb24gZmFpbGVkLCB3ZSdsbCBzdGlsbCB1c2UgbG9jYWwgc25pcHBldHNcbiAgICAgICAgY29uc29sZS5sb2coXG4gICAgICAgICAgXCJbTG9hZEZhc3RdIEF1dGhlbnRpY2F0aW9uIHVuc3VjY2Vzc2Z1bCwgdXNpbmcgbG9jYWwgc25pcHBldHMgb25seVwiXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfSlcbiAgICAuY2F0Y2goKGVycm9yKSA9PiB7XG4gICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBJbml0aWFsIGF1dGhlbnRpY2F0aW9uIHByb2Nlc3MgZmFpbGVkOlwiLCBlcnJvcik7XG4gICAgfSk7XG5cbiAgLy8gUmVtb3ZlIHBlcmlvZGljIGF1dGggY2hlY2sgYW5kIG9ubHkga2VlcCBzbmlwcGV0IHN5bmNcbiAgc2V0SW50ZXJ2YWwoYXN5bmMgKCkgPT4ge1xuICAgIGNvbnN0IGF1dGhTdGF0ZSA9IGF3YWl0IGdldEF1dGhTdGF0ZSgpO1xuICAgIGlmIChhdXRoU3RhdGUuaXNBdXRoZW50aWNhdGVkKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBzbmlwcGV0U2VydmljZS5zeW5jU25pcHBldHMoKTtcbiAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIFBlcmlvZGljIHN5bmMgZmFpbGVkOlwiLCBlcnJvcik7XG4gICAgICB9XG4gICAgfVxuICB9LCA1ICogNjAgKiAxMDAwKTtcblxuICAvLyBMaXN0ZW4gZm9yIHN0b3JhZ2UgY2hhbmdlc1xuICBicm93c2VyLnN0b3JhZ2Uub25DaGFuZ2VkLmFkZExpc3RlbmVyKChjaGFuZ2VzLCBuYW1lc3BhY2UpID0+IHtcbiAgICBpZiAobmFtZXNwYWNlID09PSBcImxvY2FsXCIgJiYgY2hhbmdlcy50b2tlbikge1xuICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEF1dGggdG9rZW4gY2hhbmdlZCwgc3luY2luZyBzbmlwcGV0cy4uLlwiKTtcbiAgICAgIGdldEF1dGhTdGF0ZSgpLnRoZW4oYXN5bmMgKGF1dGhTdGF0ZSkgPT4ge1xuICAgICAgICBpZiAoYXV0aFN0YXRlLmlzQXV0aGVudGljYXRlZCkge1xuICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICBhd2FpdCBzbmlwcGV0U2VydmljZS5zeW5jU25pcHBldHMoKTtcbiAgICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gU3luYyBhZnRlciB0b2tlbiBjaGFuZ2UgZmFpbGVkOlwiLCBlcnJvcik7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIERlZmF1bHQgc25pcHBldHMgZm9yIG5ldyBpbnN0YWxsYXRpb25zXG4gIGNvbnN0IERFRkFVTFRfU05JUFBFVFMgPSBbXG4gICAge1xuICAgICAgaWQ6IGNyeXB0by5yYW5kb21VVUlEKCksXG4gICAgICB0cmlnZ2VyOiBcIi5oaVwiLFxuICAgICAgbGFiZWw6IFwiR3JlZXRpbmdcIixcbiAgICAgIGNvbnRlbnQ6IFwidGVzdFwiLFxuICAgICAgY2F0ZWdvcnk6IFwiVGVtcGxhdGVzXCIsXG4gICAgICB0eXBlOiBcInRleHRcIiBhcyBjb25zdCxcbiAgICAgIGlzRmF2b3JpdGU6IGZhbHNlLFxuICAgIH0sXG4gIF07XG5cbiAgLy8gSW5pdGlhbGl6ZSBzdG9yYWdlIHdpdGggZGVmYXVsdCBzbmlwcGV0cyBvbiBpbnN0YWxsYXRpb25cbiAgYnJvd3Nlci5ydW50aW1lLm9uSW5zdGFsbGVkLmFkZExpc3RlbmVyKGFzeW5jIChkZXRhaWxzKSA9PiB7XG4gICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEV4dGVuc2lvbiBpbnN0YWxsZWQvdXBkYXRlZDpcIiwgZGV0YWlscy5yZWFzb24pO1xuXG4gICAgdHJ5IHtcbiAgICAgIGlmIChkZXRhaWxzLnJlYXNvbiA9PT0gXCJpbnN0YWxsXCIpIHtcbiAgICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIEluaXRpYWxpemluZyBleHRlbnNpb24gc3RvcmFnZS4uLlwiKTtcbiAgICAgICAgYXdhaXQgYnJvd3Nlci5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiBERUZBVUxUX1NOSVBQRVRTIH0pO1xuICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gU3RvcmFnZSBpbml0aWFsaXplZCBzdWNjZXNzZnVsbHlcIik7XG5cbiAgICAgICAgLy8gT25seSBvcGVuIHNldHRpbmdzIHBhZ2Ugb24gZnJlc2ggaW5zdGFsbFxuICAgICAgICBjb25zdCBpc0F1dGhlbnRpY2F0ZWQgPSBhd2FpdCBhdXRoZW50aWNhdGVFeHRlbnNpb24odHJ1ZSk7XG5cbiAgICAgICAgLy8gSWYgYXV0aGVudGljYXRlZCwgc3luYyB0aGUgZGVmYXVsdCBzbmlwcGV0cyB0byBiYWNrZW5kXG4gICAgICAgIGlmIChpc0F1dGhlbnRpY2F0ZWQpIHtcbiAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgZm9yIChjb25zdCBzbmlwcGV0IG9mIERFRkFVTFRfU05JUFBFVFMpIHtcbiAgICAgICAgICAgICAgYXdhaXQgc25pcHBldFNlcnZpY2UuY3JlYXRlU25pcHBldChzbmlwcGV0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBEZWZhdWx0IHNuaXBwZXRzIHN5bmNlZCB0byBiYWNrZW5kXCIpO1xuICAgICAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgICAgICBjb25zb2xlLmVycm9yKFwiW0xvYWRGYXN0XSBFcnJvciBzeW5jaW5nIGRlZmF1bHQgc25pcHBldHM6XCIsIGVycm9yKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIEZvciB1cGRhdGVzIG9yIG90aGVyIGNhc2VzLCBqdXN0IGNoZWNrIGF1dGggd2l0aG91dCBvcGVuaW5nIHNldHRpbmdzXG4gICAgICAgIGF3YWl0IGF1dGhlbnRpY2F0ZUV4dGVuc2lvbihmYWxzZSk7XG4gICAgICB9XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIG1hbmFnaW5nIHN0b3JhZ2U6XCIsIGVycm9yKTtcbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgLy8gQ2hlY2sgaWYgZGVmYXVsdCBzbmlwcGV0cyBhbHJlYWR5IGV4aXN0XG4gICAgICBicm93c2VyLnN0b3JhZ2UubG9jYWwuZ2V0KFtcInNuaXBwZXRzXCJdLCAocmVzdWx0KSA9PiB7XG4gICAgICAgIGlmICghcmVzdWx0LnNuaXBwZXRzIHx8IHJlc3VsdC5zbmlwcGV0cy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gSW5pdGlhbGl6aW5nIGRlZmF1bHQgc25pcHBldHMuLi5cIik7XG4gICAgICAgICAgYnJvd3Nlci5zdG9yYWdlLmxvY2FsLnNldCh7IHNuaXBwZXRzOiBERUZBVUxUX1NOSVBQRVRTIH0pO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gRXJyb3IgaW5pdGlhbGl6aW5nIGRlZmF1bHQgc25pcHBldHM6XCIsIGVycm9yKTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIFRyYWNrIGluaXRpYWxpemVkIHRhYnNcbiAgY29uc3QgaW5pdGlhbGl6ZWRUYWJzID0gbmV3IFNldCgpO1xuXG4gIC8vIEhhbmRsZSBtZXNzYWdlcyBmcm9tIGNvbnRlbnQgc2NyaXB0XG4gIGJyb3dzZXIucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoKG1lc3NhZ2UsIHNlbmRlciwgc2VuZFJlc3BvbnNlKSA9PiB7XG4gICAgaWYgKGNvbmZpZy5kZWJ1Zykge1xuICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3QgRGVidWddIE1lc3NhZ2UgcmVjZWl2ZWQ6XCIsIHtcbiAgICAgICAgbWVzc2FnZSxcbiAgICAgICAgc2VuZGVyLFxuICAgICAgICB0YWI6IHNlbmRlci50YWI/LmlkLFxuICAgICAgICB1cmw6IHNlbmRlci50YWI/LnVybCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIGlmIChtZXNzYWdlLnR5cGUgPT09IFwiQ0hFQ0tfQVVUSF9TVEFUVVNcIikge1xuICAgICAgY2hlY2tBdXRoU3RhdHVzKCkudGhlbigoaXNBdXRoZW50aWNhdGVkKSA9PiB7XG4gICAgICAgIHNlbmRSZXNwb25zZSh7IGlzQXV0aGVudGljYXRlZCB9KTtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKG1lc3NhZ2UudHlwZSA9PT0gXCJHRVRfU05JUFBFVFNcIikge1xuICAgICAgY29uc29sZS5sb2coXCJbTG9hZEZhc3RdIFJlY2VpdmVkIEdFVF9TTklQUEVUUyByZXF1ZXN0XCIpO1xuICAgICAgYnJvd3Nlci5zdG9yYWdlLmxvY2FsLmdldChbXCJzbmlwcGV0c1wiXSwgKHJlc3VsdCkgPT4ge1xuICAgICAgICBpZiAoYnJvd3Nlci5ydW50aW1lLmxhc3RFcnJvcikge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgICAgICBcIltMb2FkRmFzdF0gRXJyb3IgZmV0Y2hpbmcgc25pcHBldHM6XCIsXG4gICAgICAgICAgICBicm93c2VyLnJ1bnRpbWUubGFzdEVycm9yXG4gICAgICAgICAgKTtcbiAgICAgICAgICBzZW5kUmVzcG9uc2UoeyBlcnJvcjogYnJvd3Nlci5ydW50aW1lLmxhc3RFcnJvciB9KTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICAvLyBFbnN1cmUgc25pcHBldHMgYXJlIGFsd2F5cyByZXR1cm5lZCBhcyBhbiBhcnJheVxuICAgICAgICBsZXQgc25pcHBldHMgPSBBcnJheS5pc0FycmF5KHJlc3VsdC5zbmlwcGV0cykgPyByZXN1bHQuc25pcHBldHMgOiBbXTtcblxuICAgICAgICAvLyBMb2cgdGhlIGFjdHVhbCBzbmlwcGV0cyBmb3IgZGVidWdnaW5nXG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBSYXcgc25pcHBldHMgZnJvbSBzdG9yYWdlOlwiLCByZXN1bHQuc25pcHBldHMpO1xuICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gUHJvY2Vzc2VkIHNuaXBwZXRzIGFycmF5OlwiLCBzbmlwcGV0cyk7XG5cbiAgICAgICAgLy8gSWYgbm8gc25pcHBldHMgZm91bmQsIGluaXRpYWxpemUgd2l0aCBkZWZhdWx0IHNuaXBwZXRzXG4gICAgICAgIGlmIChzbmlwcGV0cy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgICBzbmlwcGV0cyA9IERFRkFVTFRfU05JUFBFVFM7XG4gICAgICAgICAgLy8gU3RvcmUgZGVmYXVsdCBzbmlwcGV0c1xuICAgICAgICAgIGJyb3dzZXIuc3RvcmFnZS5sb2NhbC5zZXQoeyBzbmlwcGV0czogREVGQVVMVF9TTklQUEVUUyB9KTtcbiAgICAgICAgICBjb25zb2xlLmxvZyhcbiAgICAgICAgICAgIFwiW0xvYWRGYXN0XSBObyBzbmlwcGV0cyBmb3VuZCwgdXNpbmcgZGVmYXVsdHM6XCIsXG4gICAgICAgICAgICBERUZBVUxUX1NOSVBQRVRTXG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBTZW5kaW5nIHNuaXBwZXRzIHRvIGNvbnRlbnQgc2NyaXB0OlwiLCBzbmlwcGV0cyk7XG4gICAgICAgIHNlbmRSZXNwb25zZSh7IHNuaXBwZXRzOiBzbmlwcGV0cyB9KTtcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKG1lc3NhZ2UudHlwZSA9PT0gXCJTVE9SRV9BVVRIX1RPS0VOXCIpIHtcbiAgICAgIChhc3luYyAoKSA9PiB7XG4gICAgICAgIGNvbnNvbGUubG9nKFwiW0xvYWRGYXN0XSBTdG9yaW5nIHBlcm1hbmVudCBhdXRoIHRva2VuLi4uXCIpO1xuICAgICAgICBpZiAoIW1lc3NhZ2UudG9rZW4/LnRyaW0oKSkge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIE5vIHRva2VuIHByb3ZpZGVkXCIpO1xuICAgICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogXCJObyB0b2tlbiBwcm92aWRlZFwiIH0pO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgY29uc3QgaXNWYWxpZCA9IGF3YWl0IHZlcmlmeVRva2VuKG1lc3NhZ2UudG9rZW4pO1xuICAgICAgICAgIGlmIChpc1ZhbGlkKSB7XG4gICAgICAgICAgICBjb25zb2xlLmxvZyhcIltMb2FkRmFzdF0gVG9rZW4gdmVyaWZpZWQgc3VjY2Vzc2Z1bGx5XCIpO1xuICAgICAgICAgICAgLy8gVG9rZW4gdmVyaWZpY2F0aW9uIGFscmVhZHkgc3RvcmVkIHRoZSB0b2tlbiBhbmQgdXBkYXRlZCBhdXRoIHN0YXRlXG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICBhd2FpdCBzbmlwcGV0U2VydmljZS5zeW5jU25pcHBldHMoKTtcbiAgICAgICAgICAgICAgc2VuZFJlc3BvbnNlKHsgc3VjY2VzczogdHJ1ZSB9KTtcbiAgICAgICAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXG4gICAgICAgICAgICAgICAgXCJbTG9hZEZhc3RdIEVycm9yIHN5bmNpbmcgYWZ0ZXIgdG9rZW4gc3RvcmU6XCIsXG4gICAgICAgICAgICAgICAgZXJyb3JcbiAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgICAgc2VuZFJlc3BvbnNlKHsgc3VjY2VzczogdHJ1ZSB9KTsgLy8gU3RpbGwgcmV0dXJuIHN1Y2Nlc3MgYXMgYXV0aCB3b3JrZWRcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcihcIltMb2FkRmFzdF0gVG9rZW4gdmVyaWZpY2F0aW9uIGZhaWxlZFwiKTtcbiAgICAgICAgICAgIGF3YWl0IGJyb3dzZXIuc3RvcmFnZS5sb2NhbC5yZW1vdmUoW1xuICAgICAgICAgICAgICBcInRva2VuXCIsXG4gICAgICAgICAgICAgIFwiaXNBdXRoZW50aWNhdGVkXCIsXG4gICAgICAgICAgICAgIFwiaGFzQWNjZXNzXCIsXG4gICAgICAgICAgICAgIFwiaXNTdWJzY3JpYmVkXCIsXG4gICAgICAgICAgICAgIFwidXNlckVtYWlsXCIsXG4gICAgICAgICAgICBdKTtcbiAgICAgICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogXCJJbnZhbGlkIHRva2VuXCIgfSk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIFRva2VuIHZlcmlmaWNhdGlvbiBlcnJvcjpcIiwgZXJyb3IpO1xuICAgICAgICAgIHNlbmRSZXNwb25zZSh7IHN1Y2Nlc3M6IGZhbHNlLCBlcnJvcjogXCJUb2tlbiB2ZXJpZmljYXRpb24gZXJyb3JcIiB9KTtcbiAgICAgICAgfVxuICAgICAgfSkoKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cblxuICAgIGlmIChtZXNzYWdlLnR5cGUgPT09IFwiVkVSSUZZX0FVVEhcIikge1xuICAgICAgY2hlY2tBdXRoU3RhdHVzKClcbiAgICAgICAgLnRoZW4oKGlzQXV0aGVudGljYXRlZCkgPT4ge1xuICAgICAgICAgIHNlbmRSZXNwb25zZSh7IGlzQXV0aGVudGljYXRlZCB9KTtcbiAgICAgICAgfSlcbiAgICAgICAgLmNhdGNoKChlcnJvcikgPT4ge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoXCJbTG9hZEZhc3RdIEVycm9yIHZlcmlmeWluZyBhdXRoOlwiLCBlcnJvcik7XG4gICAgICAgICAgc2VuZFJlc3BvbnNlKHsgaXNBdXRoZW50aWNhdGVkOiBmYWxzZSB9KTtcbiAgICAgICAgfSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG5cbiAgICBpZiAobWVzc2FnZS50eXBlID09PSBcIklOSVRfQ09OVEVOVF9TQ1JJUFRcIikge1xuICAgICAgY29uc3QgdGFiSWQgPSBzZW5kZXIudGFiPy5pZDtcbiAgICAgIGlmICh0YWJJZCAmJiAhaW5pdGlhbGl6ZWRUYWJzLmhhcyh0YWJJZCkpIHtcbiAgICAgICAgaW5pdGlhbGl6ZWRUYWJzLmFkZCh0YWJJZCk7XG4gICAgICAgIGNvbnNvbGUubG9nKGBbTG9hZEZhc3RdIFRhYiAke3RhYklkfSBpbml0aWFsaXplZCBmb3IgdGhlIGZpcnN0IHRpbWVgKTtcbiAgICAgICAgc2VuZFJlc3BvbnNlKHsgc3VjY2VzczogdHJ1ZSB9KTtcbiAgICAgIH0gZWxzZSBpZiAodGFiSWQpIHtcbiAgICAgICAgY29uc29sZS5sb2coYFtMb2FkRmFzdF0gVGFiICR7dGFiSWR9IGFscmVhZHkgaW5pdGlhbGl6ZWRgKTtcbiAgICAgICAgc2VuZFJlc3BvbnNlKHsgc3VjY2VzczogdHJ1ZSwgYWxyZWFkeUluaXRpYWxpemVkOiB0cnVlIH0pO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuXG4gICAgaWYgKG1lc3NhZ2UudHlwZSA9PT0gXCJSRUxPQURfUE9QVVBcIikge1xuICAgICAgLy8gTm90aWZ5IGFsbCBleHRlbnNpb24gcGFnZXMgdG8gcmVsb2FkXG4gICAgICBicm93c2VyLnJ1bnRpbWUuc2VuZE1lc3NhZ2UoeyB0eXBlOiBcIkVYVEVOU0lPTl9VUERBVEVEXCIgfSk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIENsZWFuIHVwIGluaXRpYWxpemVkIHRhYnMgd2hlbiB0aGV5J3JlIGNsb3NlZFxuICBicm93c2VyLnRhYnMub25SZW1vdmVkLmFkZExpc3RlbmVyKCh0YWJJZCkgPT4ge1xuICAgIGluaXRpYWxpemVkVGFicy5kZWxldGUodGFiSWQpO1xuICAgIGNvbnNvbGUubG9nKGBbTG9hZEZhc3RdIENsZWFuZWQgdXAgdGFiICR7dGFiSWR9YCk7XG4gIH0pO1xufSk7XG4iLCIvLyBzcmMvaW5kZXgudHNcbnZhciBfTWF0Y2hQYXR0ZXJuID0gY2xhc3Mge1xuICBjb25zdHJ1Y3RvcihtYXRjaFBhdHRlcm4pIHtcbiAgICBpZiAobWF0Y2hQYXR0ZXJuID09PSBcIjxhbGxfdXJscz5cIikge1xuICAgICAgdGhpcy5pc0FsbFVybHMgPSB0cnVlO1xuICAgICAgdGhpcy5wcm90b2NvbE1hdGNoZXMgPSBbLi4uX01hdGNoUGF0dGVybi5QUk9UT0NPTFNdO1xuICAgICAgdGhpcy5ob3N0bmFtZU1hdGNoID0gXCIqXCI7XG4gICAgICB0aGlzLnBhdGhuYW1lTWF0Y2ggPSBcIipcIjtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZ3JvdXBzID0gLyguKik6XFwvXFwvKC4qPykoXFwvLiopLy5leGVjKG1hdGNoUGF0dGVybik7XG4gICAgICBpZiAoZ3JvdXBzID09IG51bGwpXG4gICAgICAgIHRocm93IG5ldyBJbnZhbGlkTWF0Y2hQYXR0ZXJuKG1hdGNoUGF0dGVybiwgXCJJbmNvcnJlY3QgZm9ybWF0XCIpO1xuICAgICAgY29uc3QgW18sIHByb3RvY29sLCBob3N0bmFtZSwgcGF0aG5hbWVdID0gZ3JvdXBzO1xuICAgICAgdmFsaWRhdGVQcm90b2NvbChtYXRjaFBhdHRlcm4sIHByb3RvY29sKTtcbiAgICAgIHZhbGlkYXRlSG9zdG5hbWUobWF0Y2hQYXR0ZXJuLCBob3N0bmFtZSk7XG4gICAgICB2YWxpZGF0ZVBhdGhuYW1lKG1hdGNoUGF0dGVybiwgcGF0aG5hbWUpO1xuICAgICAgdGhpcy5wcm90b2NvbE1hdGNoZXMgPSBwcm90b2NvbCA9PT0gXCIqXCIgPyBbXCJodHRwXCIsIFwiaHR0cHNcIl0gOiBbcHJvdG9jb2xdO1xuICAgICAgdGhpcy5ob3N0bmFtZU1hdGNoID0gaG9zdG5hbWU7XG4gICAgICB0aGlzLnBhdGhuYW1lTWF0Y2ggPSBwYXRobmFtZTtcbiAgICB9XG4gIH1cbiAgaW5jbHVkZXModXJsKSB7XG4gICAgaWYgKHRoaXMuaXNBbGxVcmxzKVxuICAgICAgcmV0dXJuIHRydWU7XG4gICAgY29uc3QgdSA9IHR5cGVvZiB1cmwgPT09IFwic3RyaW5nXCIgPyBuZXcgVVJMKHVybCkgOiB1cmwgaW5zdGFuY2VvZiBMb2NhdGlvbiA/IG5ldyBVUkwodXJsLmhyZWYpIDogdXJsO1xuICAgIHJldHVybiAhIXRoaXMucHJvdG9jb2xNYXRjaGVzLmZpbmQoKHByb3RvY29sKSA9PiB7XG4gICAgICBpZiAocHJvdG9jb2wgPT09IFwiaHR0cFwiKVxuICAgICAgICByZXR1cm4gdGhpcy5pc0h0dHBNYXRjaCh1KTtcbiAgICAgIGlmIChwcm90b2NvbCA9PT0gXCJodHRwc1wiKVxuICAgICAgICByZXR1cm4gdGhpcy5pc0h0dHBzTWF0Y2godSk7XG4gICAgICBpZiAocHJvdG9jb2wgPT09IFwiZmlsZVwiKVxuICAgICAgICByZXR1cm4gdGhpcy5pc0ZpbGVNYXRjaCh1KTtcbiAgICAgIGlmIChwcm90b2NvbCA9PT0gXCJmdHBcIilcbiAgICAgICAgcmV0dXJuIHRoaXMuaXNGdHBNYXRjaCh1KTtcbiAgICAgIGlmIChwcm90b2NvbCA9PT0gXCJ1cm5cIilcbiAgICAgICAgcmV0dXJuIHRoaXMuaXNVcm5NYXRjaCh1KTtcbiAgICB9KTtcbiAgfVxuICBpc0h0dHBNYXRjaCh1cmwpIHtcbiAgICByZXR1cm4gdXJsLnByb3RvY29sID09PSBcImh0dHA6XCIgJiYgdGhpcy5pc0hvc3RQYXRoTWF0Y2godXJsKTtcbiAgfVxuICBpc0h0dHBzTWF0Y2godXJsKSB7XG4gICAgcmV0dXJuIHVybC5wcm90b2NvbCA9PT0gXCJodHRwczpcIiAmJiB0aGlzLmlzSG9zdFBhdGhNYXRjaCh1cmwpO1xuICB9XG4gIGlzSG9zdFBhdGhNYXRjaCh1cmwpIHtcbiAgICBpZiAoIXRoaXMuaG9zdG5hbWVNYXRjaCB8fCAhdGhpcy5wYXRobmFtZU1hdGNoKVxuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGhvc3RuYW1lTWF0Y2hSZWdleHMgPSBbXG4gICAgICB0aGlzLmNvbnZlcnRQYXR0ZXJuVG9SZWdleCh0aGlzLmhvc3RuYW1lTWF0Y2gpLFxuICAgICAgdGhpcy5jb252ZXJ0UGF0dGVyblRvUmVnZXgodGhpcy5ob3N0bmFtZU1hdGNoLnJlcGxhY2UoL15cXCpcXC4vLCBcIlwiKSlcbiAgICBdO1xuICAgIGNvbnN0IHBhdGhuYW1lTWF0Y2hSZWdleCA9IHRoaXMuY29udmVydFBhdHRlcm5Ub1JlZ2V4KHRoaXMucGF0aG5hbWVNYXRjaCk7XG4gICAgcmV0dXJuICEhaG9zdG5hbWVNYXRjaFJlZ2V4cy5maW5kKChyZWdleCkgPT4gcmVnZXgudGVzdCh1cmwuaG9zdG5hbWUpKSAmJiBwYXRobmFtZU1hdGNoUmVnZXgudGVzdCh1cmwucGF0aG5hbWUpO1xuICB9XG4gIGlzRmlsZU1hdGNoKHVybCkge1xuICAgIHRocm93IEVycm9yKFwiTm90IGltcGxlbWVudGVkOiBmaWxlOi8vIHBhdHRlcm4gbWF0Y2hpbmcuIE9wZW4gYSBQUiB0byBhZGQgc3VwcG9ydFwiKTtcbiAgfVxuICBpc0Z0cE1hdGNoKHVybCkge1xuICAgIHRocm93IEVycm9yKFwiTm90IGltcGxlbWVudGVkOiBmdHA6Ly8gcGF0dGVybiBtYXRjaGluZy4gT3BlbiBhIFBSIHRvIGFkZCBzdXBwb3J0XCIpO1xuICB9XG4gIGlzVXJuTWF0Y2godXJsKSB7XG4gICAgdGhyb3cgRXJyb3IoXCJOb3QgaW1wbGVtZW50ZWQ6IHVybjovLyBwYXR0ZXJuIG1hdGNoaW5nLiBPcGVuIGEgUFIgdG8gYWRkIHN1cHBvcnRcIik7XG4gIH1cbiAgY29udmVydFBhdHRlcm5Ub1JlZ2V4KHBhdHRlcm4pIHtcbiAgICBjb25zdCBlc2NhcGVkID0gdGhpcy5lc2NhcGVGb3JSZWdleChwYXR0ZXJuKTtcbiAgICBjb25zdCBzdGFyc1JlcGxhY2VkID0gZXNjYXBlZC5yZXBsYWNlKC9cXFxcXFwqL2csIFwiLipcIik7XG4gICAgcmV0dXJuIFJlZ0V4cChgXiR7c3RhcnNSZXBsYWNlZH0kYCk7XG4gIH1cbiAgZXNjYXBlRm9yUmVnZXgoc3RyaW5nKSB7XG4gICAgcmV0dXJuIHN0cmluZy5yZXBsYWNlKC9bLiorP14ke30oKXxbXFxdXFxcXF0vZywgXCJcXFxcJCZcIik7XG4gIH1cbn07XG52YXIgTWF0Y2hQYXR0ZXJuID0gX01hdGNoUGF0dGVybjtcbk1hdGNoUGF0dGVybi5QUk9UT0NPTFMgPSBbXCJodHRwXCIsIFwiaHR0cHNcIiwgXCJmaWxlXCIsIFwiZnRwXCIsIFwidXJuXCJdO1xudmFyIEludmFsaWRNYXRjaFBhdHRlcm4gPSBjbGFzcyBleHRlbmRzIEVycm9yIHtcbiAgY29uc3RydWN0b3IobWF0Y2hQYXR0ZXJuLCByZWFzb24pIHtcbiAgICBzdXBlcihgSW52YWxpZCBtYXRjaCBwYXR0ZXJuIFwiJHttYXRjaFBhdHRlcm59XCI6ICR7cmVhc29ufWApO1xuICB9XG59O1xuZnVuY3Rpb24gdmFsaWRhdGVQcm90b2NvbChtYXRjaFBhdHRlcm4sIHByb3RvY29sKSB7XG4gIGlmICghTWF0Y2hQYXR0ZXJuLlBST1RPQ09MUy5pbmNsdWRlcyhwcm90b2NvbCkgJiYgcHJvdG9jb2wgIT09IFwiKlwiKVxuICAgIHRocm93IG5ldyBJbnZhbGlkTWF0Y2hQYXR0ZXJuKFxuICAgICAgbWF0Y2hQYXR0ZXJuLFxuICAgICAgYCR7cHJvdG9jb2x9IG5vdCBhIHZhbGlkIHByb3RvY29sICgke01hdGNoUGF0dGVybi5QUk9UT0NPTFMuam9pbihcIiwgXCIpfSlgXG4gICAgKTtcbn1cbmZ1bmN0aW9uIHZhbGlkYXRlSG9zdG5hbWUobWF0Y2hQYXR0ZXJuLCBob3N0bmFtZSkge1xuICBpZiAoaG9zdG5hbWUuaW5jbHVkZXMoXCI6XCIpKVxuICAgIHRocm93IG5ldyBJbnZhbGlkTWF0Y2hQYXR0ZXJuKG1hdGNoUGF0dGVybiwgYEhvc3RuYW1lIGNhbm5vdCBpbmNsdWRlIGEgcG9ydGApO1xuICBpZiAoaG9zdG5hbWUuaW5jbHVkZXMoXCIqXCIpICYmIGhvc3RuYW1lLmxlbmd0aCA+IDEgJiYgIWhvc3RuYW1lLnN0YXJ0c1dpdGgoXCIqLlwiKSlcbiAgICB0aHJvdyBuZXcgSW52YWxpZE1hdGNoUGF0dGVybihcbiAgICAgIG1hdGNoUGF0dGVybixcbiAgICAgIGBJZiB1c2luZyBhIHdpbGRjYXJkICgqKSwgaXQgbXVzdCBnbyBhdCB0aGUgc3RhcnQgb2YgdGhlIGhvc3RuYW1lYFxuICAgICk7XG59XG5mdW5jdGlvbiB2YWxpZGF0ZVBhdGhuYW1lKG1hdGNoUGF0dGVybiwgcGF0aG5hbWUpIHtcbiAgcmV0dXJuO1xufVxuZXhwb3J0IHtcbiAgSW52YWxpZE1hdGNoUGF0dGVybixcbiAgTWF0Y2hQYXR0ZXJuXG59O1xuIl0sIm5hbWVzIjpbImJyb3dzZXIiLCJfYnJvd3NlciIsImZyZWV6ZSIsInNlYWwiLCJhcHBseSIsImNvbnN0cnVjdCIsImdldEdsb2JhbCIsIl9jcmVhdGVUcnVzdGVkVHlwZXNQb2xpY3kiLCJodG1sIiwiX2NyZWF0ZUhvb2tzTWFwIiwid2luZG93IiwiTVVTVEFDSEVfRVhQUiIsIkVSQl9FWFBSIiwiVE1QTElUX0VYUFIiLCJEQVRBX0FUVFIiLCJBUklBX0FUVFIiLCJJU19TQ1JJUFRfT1JfREFUQSIsIkFUVFJfV0hJVEVTUEFDRSIsIkNVU1RPTV9FTEVNRU5UIiwiaXNSZWdleE9yRnVuY3Rpb24iLCJfcGFyc2VDb25maWciLCJfY2hlY2tWYWxpZE5hbWVzcGFjZSIsIl9mb3JjZVJlbW92ZSIsIl9yZW1vdmVBdHRyaWJ1dGUiLCJfaW5pdERvY3VtZW50IiwiX2NyZWF0ZU5vZGVJdGVyYXRvciIsIl9pc0Nsb2JiZXJlZCIsIl9pc05vZGUiLCJob29rcyIsIl9zYW5pdGl6ZUVsZW1lbnRzIiwiX2lzVmFsaWRBdHRyaWJ1dGUiLCJfaXNCYXNpY0N1c3RvbUVsZW1lbnQiLCJfc2FuaXRpemVBdHRyaWJ1dGVzIiwiX3Nhbml0aXplU2hhZG93RE9NIiwiRE9NUHVyaWZ5IiwicmVzdWx0IiwiX2EiLCJfYiJdLCJtYXBwaW5ncyI6Ijs7O0FBQU8sV0FBUyxpQkFBaUIsS0FBSztBQUNwQyxRQUFJLE9BQU8sUUFBUSxPQUFPLFFBQVEsV0FBWSxRQUFPLEVBQUUsTUFBTSxJQUFLO0FBQ2xFLFdBQU87QUFBQSxFQUNUO0FDRk8sUUFBTUEsY0FBVSxzQkFBVyxZQUFYLG1CQUFvQixZQUFwQixtQkFBNkIsTUFDaEQsV0FBVyxVQUNYLFdBQVc7QUNGUixRQUFNLFVBQVVDO0FDR1YsUUFBQSxVQUFVO0FBRWhCLFFBQU0sU0FBUztBQUFBO0FBQUEsSUFFcEIsU0FBeUI7QUFBQSxJQUN6QixnQkFDSSxDQUFDLHVCQUF1QjtBQUFBLElBRTVCLE9BQU87QUFBQSxJQUNQLE1BQU07QUFBQSxNQUNKLG1CQUFtQjtBQUFBLE1BQ25CLGlCQUFpQixLQUFLLEtBQUs7QUFBQTtBQUFBLElBQUE7QUFBQSxFQUUvQjs7QUNFQSxpQkFBc0IsWUFBWSxPQUFpQztBQUNqRSxVQUFNLGNBQWM7QUFDcEIsVUFBTSxjQUFjO0FBRXBCLFFBQUksVUFBVTtBQUVkLFdBQU8sVUFBVSxhQUFhO0FBQ3hCLFVBQUE7QUFDTSxnQkFBQTtBQUFBLFVBQ04sc0RBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFFBQ2pCO0FBQ0EsY0FBTSxXQUFXLE1BQU0sTUFBTSxHQUFHLE9BQU8sT0FBTyxjQUFjO0FBQUEsVUFDMUQsUUFBUTtBQUFBLFVBQ1IsU0FBUztBQUFBLFlBQ1AsZ0JBQWdCO0FBQUEsWUFDaEIsUUFBUTtBQUFBLFlBQ1IsZUFBZTtBQUFBO0FBQUEsWUFFZixpQkFBaUI7QUFBQSxVQUNuQjtBQUFBO0FBQUEsVUFFQSxhQUFhO0FBQUE7QUFBQSxVQUViLE9BQU87QUFBQTtBQUFBLFVBRVAsTUFBTTtBQUFBLFFBQUEsQ0FDUDtBQUVLLGNBQUEsT0FBTyxNQUFNLFNBQVMsS0FBSztBQUN6QixnQkFBQSxJQUFJLDJDQUEyQyxJQUFJO0FBRXZELFlBQUEsQ0FBQyxTQUFTLElBQUk7QUFDUixrQkFBQSxNQUFNLHlDQUF5QyxJQUFJO0FBQ3BELGlCQUFBO0FBQUEsUUFBQTtBQUlULGNBQU0sVUFBVSxDQUFDLEVBQUUsS0FBSyxVQUFVLEtBQUs7QUFFdkMsWUFBSSxTQUFTO0FBQ1gsa0JBQVEsSUFBSSx3Q0FBd0M7QUFDOUMsZ0JBQUEsT0FBTyxRQUFRLE1BQU0sSUFBSTtBQUFBLFlBQzdCLGlCQUFpQjtBQUFBLFlBQ2pCO0FBQUEsWUFDQSxXQUFXLEtBQUssU0FBUztBQUFBLFlBQ3pCLFdBQVc7QUFBQSxVQUFBLENBQ1o7QUFHRCxpQkFBTyxRQUFRLFlBQVk7QUFBQSxZQUN6QixNQUFNO0FBQUEsWUFDTixpQkFBaUI7QUFBQSxVQUFBLENBQ2xCO0FBRU0saUJBQUE7QUFBQSxRQUFBO0FBR0QsZ0JBQUE7QUFBQSxVQUNOO0FBQUEsVUFDQTtBQUFBLFFBQ0Y7QUFDTyxlQUFBO0FBQUEsZUFDQSxPQUFPO0FBQ2Q7QUFDUSxnQkFBQTtBQUFBLFVBQ04sZ0RBQWdELE9BQU8sSUFBSSxXQUFXO0FBQUEsVUFDdEU7QUFBQSxRQUNGO0FBR0EsWUFBSSxpQkFBaUIsYUFBYSxNQUFNLFlBQVksbUJBQW1CO0FBQ3JFLGtCQUFRLElBQUksa0RBQWtEO0FBQ3RELGtCQUFBO0FBQUEsWUFDTjtBQUFBLFVBQ0Y7QUFDUSxrQkFBQTtBQUFBLFlBQ047QUFBQSxVQUNGO0FBQ1Esa0JBQUE7QUFBQSxZQUNOO0FBQUEsVUFDRjtBQUFBLFFBQUE7QUFHRixZQUFJLFdBQVcsYUFBYTtBQUMxQixrQkFBUSxNQUFNLDJDQUEyQztBQUNsRCxpQkFBQTtBQUFBLFFBQUE7QUFJVCxjQUFNLElBQUk7QUFBQSxVQUFRLENBQUMsWUFDakIsV0FBVyxTQUFTLGNBQWMsS0FBSyxJQUFJLEdBQUcsVUFBVSxDQUFDLENBQUM7QUFBQSxRQUM1RDtBQUFBLE1BQUE7QUFBQSxJQUNGO0FBR0ssV0FBQTtBQUFBLEVBQ1Q7QUFFQSxpQkFBc0Isa0JBQW9DO0FBQ3BELFFBQUE7QUFDRixjQUFRLElBQUksb0NBQW9DO0FBQzFDLFlBQUEsUUFBUSxNQUFNLGFBQWE7QUFFN0IsVUFBQSxDQUFDLE1BQU0sT0FBTztBQUNoQixnQkFBUSxJQUFJLGdDQUFnQztBQUNyQyxlQUFBO0FBQUEsTUFBQTtBQUdMLFVBQUEsQ0FBQyxNQUFNLGlCQUFpQjtBQUMxQixjQUFNLFVBQVUsTUFBTSxZQUFZLE1BQU0sS0FBSztBQUM3QyxnQkFBUSxJQUFJLDJCQUEyQixFQUFFLFFBQUEsQ0FBUztBQUVsRCxlQUFPLFFBQVEsWUFBWTtBQUFBLFVBQ3pCLE1BQU07QUFBQSxVQUNOLGlCQUFpQjtBQUFBLFFBQUEsQ0FDbEI7QUFFRCxZQUFJLENBQUMsU0FBUztBQUNaLGdCQUFNLGVBQWU7QUFBQSxRQUFBO0FBR2hCLGVBQUE7QUFBQSxNQUFBO0FBR0YsYUFBQTtBQUFBLGFBQ0EsT0FBTztBQUNOLGNBQUEsTUFBTSx1Q0FBdUMsS0FBSztBQUMxRCxZQUFNLGVBQWU7QUFDZCxhQUFBO0FBQUEsSUFBQTtBQUFBLEVBRVg7QUFFc0IsaUJBQUEsc0JBQ3BCLHFCQUE4QixPQUNaO0FBQ2QsUUFBQTtBQUNGLGNBQVEsSUFBSSx3Q0FBd0M7QUFDOUMsWUFBQSxRQUFRLE1BQU0sYUFBYTtBQUdqQyxVQUFJLE1BQU0sT0FBTztBQUNmLGdCQUFRLElBQUksNkNBQTZDO0FBQ3pELGNBQU0sVUFBVSxNQUFNLFlBQVksTUFBTSxLQUFLO0FBQzdDLFlBQUksU0FBUztBQUNKLGlCQUFBO0FBQUEsUUFBQTtBQUFBLE1BQ1Q7QUFJRixVQUFJLG9CQUFvQjtBQUN0QixnQkFBUSxJQUFJLHlEQUF5RDtBQUMvRCxjQUFBLGNBQWMsR0FBRyxPQUFPLE9BQU87QUFDckMsY0FBTSxPQUFPLEtBQUssT0FBTyxFQUFFLEtBQUssYUFBYTtBQUFBLE1BQUEsT0FDeEM7QUFDTCxnQkFBUSxJQUFJLGtEQUFrRDtBQUFBLE1BQUE7QUFJaEUsWUFBTSxlQUFlO0FBQ2QsYUFBQTtBQUFBLGFBQ0EsT0FBTztBQUNOLGNBQUEsTUFBTSxvQ0FBb0MsS0FBSztBQUNoRCxhQUFBO0FBQUEsSUFBQTtBQUFBLEVBRVg7QUFFQSxpQkFBc0IsZUFBbUM7QUFDbkQsUUFBQTtBQUNGLFlBQU0sUUFBUSxNQUFNLE9BQU8sUUFBUSxNQUFNLElBQUk7QUFBQSxRQUMzQztBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLE1BQUEsQ0FDRDtBQUVNLGFBQUE7QUFBQSxRQUNMLGlCQUFpQixDQUFDLENBQUMsTUFBTTtBQUFBLFFBQ3pCLE9BQU8sTUFBTSxTQUFTO0FBQUEsUUFDdEIsV0FBVyxNQUFNO0FBQUEsUUFDakIsV0FBVyxDQUFDLENBQUMsTUFBTTtBQUFBLE1BQ3JCO0FBQUEsYUFDTyxPQUFPO0FBQ04sY0FBQSxNQUFNLHdDQUF3QyxLQUFLO0FBQ3BELGFBQUE7QUFBQSxRQUNMLGlCQUFpQjtBQUFBLFFBQ2pCLE9BQU87QUFBQSxRQUNQLFdBQVc7QUFBQSxNQUNiO0FBQUEsSUFBQTtBQUFBLEVBRUo7QUFFQSxpQkFBc0IsaUJBQWdDO0FBQ2hELFFBQUE7QUFDSSxZQUFBLE9BQU8sUUFBUSxNQUFNLE9BQU87QUFBQSxRQUNoQztBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLE1BQUEsQ0FDRDtBQUNELGFBQU8sUUFBUSxZQUFZO0FBQUEsUUFDekIsTUFBTTtBQUFBLFFBQ04saUJBQWlCO0FBQUEsTUFBQSxDQUNsQjtBQUFBLGFBQ00sT0FBTztBQUNOLGNBQUEsTUFBTSx5Q0FBeUMsS0FBSztBQUFBLElBQUE7QUFBQSxFQUVoRTs7RUNuT0E7QUFFQSxRQUFNO0FBQUEsSUFDSjtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxFQUNGLElBQUk7QUFDSixNQUFJO0FBQUEsSUFDRjtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsRUFDRixJQUFJO0FBQ0osTUFBSTtBQUFBLElBQ0Y7QUFBQSxJQUNBO0FBQUEsRUFDRixJQUFJLE9BQU8sWUFBWSxlQUFlO0FBQ3RDLE1BQUksQ0FBQyxRQUFRO0FBQ1gsYUFBUyxTQUFTQyxRQUFPLEdBQUc7QUFDMUIsYUFBTztBQUFBLElBQ1I7QUFBQSxFQUNIO0FBQ0EsTUFBSSxDQUFDLE1BQU07QUFDVCxXQUFPLFNBQVNDLE1BQUssR0FBRztBQUN0QixhQUFPO0FBQUEsSUFDUjtBQUFBLEVBQ0g7QUFDQSxNQUFJLENBQUMsT0FBTztBQUNWLFlBQVEsU0FBU0MsT0FBTSxLQUFLLFdBQVcsTUFBTTtBQUMzQyxhQUFPLElBQUksTUFBTSxXQUFXLElBQUk7QUFBQSxJQUNqQztBQUFBLEVBQ0g7QUFDQSxNQUFJLENBQUMsV0FBVztBQUNkLGdCQUFZLFNBQVNDLFdBQVUsTUFBTSxNQUFNO0FBQ3pDLGFBQU8sSUFBSSxLQUFLLEdBQUcsSUFBSTtBQUFBLElBQ3hCO0FBQUEsRUFDSDtBQUNBLFFBQU0sZUFBZSxRQUFRLE1BQU0sVUFBVSxPQUFPO0FBQ3BELFFBQU0sbUJBQW1CLFFBQVEsTUFBTSxVQUFVLFdBQVc7QUFDNUQsUUFBTSxXQUFXLFFBQVEsTUFBTSxVQUFVLEdBQUc7QUFDNUMsUUFBTSxZQUFZLFFBQVEsTUFBTSxVQUFVLElBQUk7QUFDOUMsUUFBTSxjQUFjLFFBQVEsTUFBTSxVQUFVLE1BQU07QUFDbEQsUUFBTSxvQkFBb0IsUUFBUSxPQUFPLFVBQVUsV0FBVztBQUM5RCxRQUFNLGlCQUFpQixRQUFRLE9BQU8sVUFBVSxRQUFRO0FBQ3hELFFBQU0sY0FBYyxRQUFRLE9BQU8sVUFBVSxLQUFLO0FBQ2xELFFBQU0sZ0JBQWdCLFFBQVEsT0FBTyxVQUFVLE9BQU87QUFDdEQsUUFBTSxnQkFBZ0IsUUFBUSxPQUFPLFVBQVUsT0FBTztBQUN0RCxRQUFNLGFBQWEsUUFBUSxPQUFPLFVBQVUsSUFBSTtBQUNoRCxRQUFNLHVCQUF1QixRQUFRLE9BQU8sVUFBVSxjQUFjO0FBQ3BFLFFBQU0sYUFBYSxRQUFRLE9BQU8sVUFBVSxJQUFJO0FBQ2hELFFBQU0sa0JBQWtCLFlBQVksU0FBUztBQU83QyxXQUFTLFFBQVEsTUFBTTtBQUNyQixXQUFPLFNBQVUsU0FBUztBQUN4QixVQUFJLG1CQUFtQixRQUFRO0FBQzdCLGdCQUFRLFlBQVk7QUFBQSxNQUMxQjtBQUNJLGVBQVMsT0FBTyxVQUFVLFFBQVEsT0FBTyxJQUFJLE1BQU0sT0FBTyxJQUFJLE9BQU8sSUFBSSxDQUFDLEdBQUcsT0FBTyxHQUFHLE9BQU8sTUFBTSxRQUFRO0FBQzFHLGFBQUssT0FBTyxDQUFDLElBQUksVUFBVSxJQUFJO0FBQUEsTUFDckM7QUFDSSxhQUFPLE1BQU0sTUFBTSxTQUFTLElBQUk7QUFBQSxJQUNqQztBQUFBLEVBQ0g7QUFPQSxXQUFTLFlBQVksTUFBTTtBQUN6QixXQUFPLFdBQVk7QUFDakIsZUFBUyxRQUFRLFVBQVUsUUFBUSxPQUFPLElBQUksTUFBTSxLQUFLLEdBQUcsUUFBUSxHQUFHLFFBQVEsT0FBTyxTQUFTO0FBQzdGLGFBQUssS0FBSyxJQUFJLFVBQVUsS0FBSztBQUFBLE1BQ25DO0FBQ0ksYUFBTyxVQUFVLE1BQU0sSUFBSTtBQUFBLElBQzVCO0FBQUEsRUFDSDtBQVNBLFdBQVMsU0FBUyxLQUFLLE9BQU87QUFDNUIsUUFBSSxvQkFBb0IsVUFBVSxTQUFTLEtBQUssVUFBVSxDQUFDLE1BQU0sU0FBWSxVQUFVLENBQUMsSUFBSTtBQUM1RixRQUFJLGdCQUFnQjtBQUlsQixxQkFBZSxLQUFLLElBQUk7QUFBQSxJQUM1QjtBQUNFLFFBQUksSUFBSSxNQUFNO0FBQ2QsV0FBTyxLQUFLO0FBQ1YsVUFBSSxVQUFVLE1BQU0sQ0FBQztBQUNyQixVQUFJLE9BQU8sWUFBWSxVQUFVO0FBQy9CLGNBQU0sWUFBWSxrQkFBa0IsT0FBTztBQUMzQyxZQUFJLGNBQWMsU0FBUztBQUV6QixjQUFJLENBQUMsU0FBUyxLQUFLLEdBQUc7QUFDcEIsa0JBQU0sQ0FBQyxJQUFJO0FBQUEsVUFDckI7QUFDUSxvQkFBVTtBQUFBLFFBQ2xCO0FBQUEsTUFDQTtBQUNJLFVBQUksT0FBTyxJQUFJO0FBQUEsSUFDbkI7QUFDRSxXQUFPO0FBQUEsRUFDVDtBQU9BLFdBQVMsV0FBVyxPQUFPO0FBQ3pCLGFBQVMsUUFBUSxHQUFHLFFBQVEsTUFBTSxRQUFRLFNBQVM7QUFDakQsWUFBTSxrQkFBa0IscUJBQXFCLE9BQU8sS0FBSztBQUN6RCxVQUFJLENBQUMsaUJBQWlCO0FBQ3BCLGNBQU0sS0FBSyxJQUFJO0FBQUEsTUFDckI7QUFBQSxJQUNBO0FBQ0UsV0FBTztBQUFBLEVBQ1Q7QUFPQSxXQUFTLE1BQU0sUUFBUTtBQUNyQixVQUFNLFlBQVksT0FBTyxJQUFJO0FBQzdCLGVBQVcsQ0FBQyxVQUFVLEtBQUssS0FBSyxRQUFRLE1BQU0sR0FBRztBQUMvQyxZQUFNLGtCQUFrQixxQkFBcUIsUUFBUSxRQUFRO0FBQzdELFVBQUksaUJBQWlCO0FBQ25CLFlBQUksTUFBTSxRQUFRLEtBQUssR0FBRztBQUN4QixvQkFBVSxRQUFRLElBQUksV0FBVyxLQUFLO0FBQUEsUUFDOUMsV0FBaUIsU0FBUyxPQUFPLFVBQVUsWUFBWSxNQUFNLGdCQUFnQixRQUFRO0FBQzdFLG9CQUFVLFFBQVEsSUFBSSxNQUFNLEtBQUs7QUFBQSxRQUN6QyxPQUFhO0FBQ0wsb0JBQVUsUUFBUSxJQUFJO0FBQUEsUUFDOUI7QUFBQSxNQUNBO0FBQUEsSUFDQTtBQUNFLFdBQU87QUFBQSxFQUNUO0FBUUEsV0FBUyxhQUFhLFFBQVEsTUFBTTtBQUNsQyxXQUFPLFdBQVcsTUFBTTtBQUN0QixZQUFNLE9BQU8seUJBQXlCLFFBQVEsSUFBSTtBQUNsRCxVQUFJLE1BQU07QUFDUixZQUFJLEtBQUssS0FBSztBQUNaLGlCQUFPLFFBQVEsS0FBSyxHQUFHO0FBQUEsUUFDL0I7QUFDTSxZQUFJLE9BQU8sS0FBSyxVQUFVLFlBQVk7QUFDcEMsaUJBQU8sUUFBUSxLQUFLLEtBQUs7QUFBQSxRQUNqQztBQUFBLE1BQ0E7QUFDSSxlQUFTLGVBQWUsTUFBTTtBQUFBLElBQ2xDO0FBQ0UsYUFBUyxnQkFBZ0I7QUFDdkIsYUFBTztBQUFBLElBQ1g7QUFDRSxXQUFPO0FBQUEsRUFDVDtBQUVBLFFBQU0sU0FBUyxPQUFPLENBQUMsS0FBSyxRQUFRLFdBQVcsV0FBVyxRQUFRLFdBQVcsU0FBUyxTQUFTLEtBQUssT0FBTyxPQUFPLE9BQU8sU0FBUyxjQUFjLFFBQVEsTUFBTSxVQUFVLFVBQVUsV0FBVyxVQUFVLFFBQVEsUUFBUSxPQUFPLFlBQVksV0FBVyxRQUFRLFlBQVksTUFBTSxhQUFhLE9BQU8sV0FBVyxPQUFPLFVBQVUsT0FBTyxPQUFPLE1BQU0sTUFBTSxXQUFXLE1BQU0sWUFBWSxjQUFjLFVBQVUsUUFBUSxVQUFVLFFBQVEsTUFBTSxNQUFNLE1BQU0sTUFBTSxNQUFNLE1BQU0sUUFBUSxVQUFVLFVBQVUsTUFBTSxRQUFRLEtBQUssT0FBTyxTQUFTLE9BQU8sT0FBTyxTQUFTLFVBQVUsTUFBTSxRQUFRLE9BQU8sUUFBUSxXQUFXLFFBQVEsWUFBWSxTQUFTLE9BQU8sUUFBUSxNQUFNLFlBQVksVUFBVSxVQUFVLEtBQUssV0FBVyxPQUFPLFlBQVksS0FBSyxNQUFNLE1BQU0sUUFBUSxLQUFLLFFBQVEsV0FBVyxVQUFVLFVBQVUsU0FBUyxVQUFVLFVBQVUsUUFBUSxVQUFVLFVBQVUsU0FBUyxPQUFPLFdBQVcsT0FBTyxTQUFTLFNBQVMsTUFBTSxZQUFZLFlBQVksU0FBUyxNQUFNLFNBQVMsUUFBUSxNQUFNLFNBQVMsTUFBTSxLQUFLLE1BQU0sT0FBTyxTQUFTLEtBQUssQ0FBQztBQUMvK0IsUUFBTSxRQUFRLE9BQU8sQ0FBQyxPQUFPLEtBQUssWUFBWSxlQUFlLGdCQUFnQixnQkFBZ0IsaUJBQWlCLG9CQUFvQixVQUFVLFlBQVksUUFBUSxRQUFRLFdBQVcsVUFBVSxRQUFRLEtBQUssU0FBUyxZQUFZLFNBQVMsU0FBUyxRQUFRLGtCQUFrQixVQUFVLFFBQVEsWUFBWSxTQUFTLFFBQVEsV0FBVyxXQUFXLFlBQVksa0JBQWtCLFFBQVEsUUFBUSxTQUFTLFVBQVUsVUFBVSxRQUFRLFlBQVksU0FBUyxRQUFRLFNBQVMsUUFBUSxPQUFPLENBQUM7QUFDemQsUUFBTSxhQUFhLE9BQU8sQ0FBQyxXQUFXLGlCQUFpQix1QkFBdUIsZUFBZSxvQkFBb0IscUJBQXFCLHFCQUFxQixrQkFBa0IsZ0JBQWdCLFdBQVcsV0FBVyxXQUFXLFdBQVcsV0FBVyxrQkFBa0IsV0FBVyxXQUFXLGVBQWUsZ0JBQWdCLFlBQVksZ0JBQWdCLHNCQUFzQixlQUFlLFVBQVUsY0FBYyxDQUFDO0FBS3JaLFFBQU0sZ0JBQWdCLE9BQU8sQ0FBQyxXQUFXLGlCQUFpQixVQUFVLFdBQVcsYUFBYSxvQkFBb0Isa0JBQWtCLGlCQUFpQixpQkFBaUIsaUJBQWlCLFNBQVMsYUFBYSxRQUFRLGdCQUFnQixhQUFhLFdBQVcsaUJBQWlCLFVBQVUsT0FBTyxjQUFjLFdBQVcsS0FBSyxDQUFDO0FBQzVULFFBQU0sV0FBVyxPQUFPLENBQUMsUUFBUSxZQUFZLFVBQVUsV0FBVyxTQUFTLFVBQVUsTUFBTSxjQUFjLGlCQUFpQixNQUFNLE1BQU0sU0FBUyxXQUFXLFlBQVksU0FBUyxRQUFRLE1BQU0sVUFBVSxTQUFTLFVBQVUsUUFBUSxRQUFRLFdBQVcsVUFBVSxPQUFPLFNBQVMsT0FBTyxVQUFVLGNBQWMsYUFBYSxDQUFDO0FBRzVULFFBQU0sbUJBQW1CLE9BQU8sQ0FBQyxXQUFXLGVBQWUsY0FBYyxZQUFZLGFBQWEsV0FBVyxXQUFXLFVBQVUsVUFBVSxTQUFTLGFBQWEsY0FBYyxrQkFBa0IsZUFBZSxNQUFNLENBQUM7QUFDeE4sUUFBTSxPQUFPLE9BQU8sQ0FBQyxPQUFPLENBQUM7QUFFN0IsUUFBTSxPQUFPLE9BQU8sQ0FBQyxVQUFVLFVBQVUsU0FBUyxPQUFPLGtCQUFrQixnQkFBZ0Isd0JBQXdCLFlBQVksY0FBYyxXQUFXLFVBQVUsV0FBVyxlQUFlLGVBQWUsV0FBVyxRQUFRLFNBQVMsU0FBUyxTQUFTLFFBQVEsV0FBVyxZQUFZLGdCQUFnQixVQUFVLGVBQWUsWUFBWSxZQUFZLFdBQVcsT0FBTyxZQUFZLDJCQUEyQix5QkFBeUIsWUFBWSxhQUFhLFdBQVcsZ0JBQWdCLFFBQVEsT0FBTyxXQUFXLFVBQVUsVUFBVSxRQUFRLFFBQVEsWUFBWSxNQUFNLGFBQWEsYUFBYSxTQUFTLFFBQVEsU0FBUyxRQUFRLFFBQVEsV0FBVyxRQUFRLE9BQU8sT0FBTyxhQUFhLFNBQVMsVUFBVSxPQUFPLGFBQWEsWUFBWSxTQUFTLFFBQVEsU0FBUyxXQUFXLGNBQWMsVUFBVSxRQUFRLFdBQVcsV0FBVyxlQUFlLGVBQWUsV0FBVyxpQkFBaUIsdUJBQXVCLFVBQVUsV0FBVyxXQUFXLGNBQWMsWUFBWSxPQUFPLFlBQVksT0FBTyxZQUFZLFFBQVEsUUFBUSxXQUFXLGNBQWMsU0FBUyxZQUFZLFNBQVMsUUFBUSxTQUFTLFFBQVEsV0FBVyxTQUFTLE9BQU8sVUFBVSxRQUFRLFNBQVMsV0FBVyxZQUFZLFNBQVMsYUFBYSxRQUFRLFVBQVUsVUFBVSxTQUFTLFNBQVMsUUFBUSxTQUFTLE1BQU0sQ0FBQztBQUN6dUMsUUFBTSxNQUFNLE9BQU8sQ0FBQyxpQkFBaUIsY0FBYyxZQUFZLHNCQUFzQixhQUFhLFVBQVUsaUJBQWlCLGlCQUFpQixXQUFXLGlCQUFpQixrQkFBa0IsU0FBUyxRQUFRLE1BQU0sU0FBUyxRQUFRLGlCQUFpQixhQUFhLGFBQWEsU0FBUyx1QkFBdUIsK0JBQStCLGlCQUFpQixtQkFBbUIsTUFBTSxNQUFNLEtBQUssTUFBTSxNQUFNLG1CQUFtQixhQUFhLFdBQVcsV0FBVyxPQUFPLFlBQVksYUFBYSxPQUFPLFlBQVksUUFBUSxnQkFBZ0IsYUFBYSxVQUFVLGVBQWUsZUFBZSxpQkFBaUIsZUFBZSxhQUFhLG9CQUFvQixnQkFBZ0IsY0FBYyxnQkFBZ0IsZUFBZSxNQUFNLE1BQU0sTUFBTSxNQUFNLGNBQWMsWUFBWSxpQkFBaUIscUJBQXFCLFVBQVUsUUFBUSxNQUFNLG1CQUFtQixNQUFNLE9BQU8sYUFBYSxLQUFLLE1BQU0sTUFBTSxNQUFNLE1BQU0sV0FBVyxhQUFhLGNBQWMsWUFBWSxRQUFRLGdCQUFnQixrQkFBa0IsZ0JBQWdCLG9CQUFvQixrQkFBa0IsU0FBUyxjQUFjLGNBQWMsZ0JBQWdCLGdCQUFnQixlQUFlLGVBQWUsb0JBQW9CLGFBQWEsT0FBTyxRQUFRLFNBQVMsVUFBVSxRQUFRLE9BQU8sUUFBUSxjQUFjLFVBQVUsWUFBWSxXQUFXLFNBQVMsVUFBVSxlQUFlLFVBQVUsWUFBWSxlQUFlLFFBQVEsY0FBYyx1QkFBdUIsb0JBQW9CLGdCQUFnQixVQUFVLGlCQUFpQix1QkFBdUIsa0JBQWtCLEtBQUssTUFBTSxNQUFNLFVBQVUsUUFBUSxRQUFRLGVBQWUsYUFBYSxXQUFXLFVBQVUsVUFBVSxTQUFTLFFBQVEsbUJBQW1CLFNBQVMsb0JBQW9CLG9CQUFvQixnQkFBZ0IsZUFBZSxnQkFBZ0IsZUFBZSxjQUFjLGdCQUFnQixvQkFBb0IscUJBQXFCLGtCQUFrQixtQkFBbUIscUJBQXFCLGtCQUFrQixVQUFVLGdCQUFnQixTQUFTLGdCQUFnQixrQkFBa0IsWUFBWSxlQUFlLFdBQVcsV0FBVyxhQUFhLG9CQUFvQixlQUFlLG1CQUFtQixrQkFBa0IsY0FBYyxRQUFRLE1BQU0sTUFBTSxXQUFXLFVBQVUsV0FBVyxjQUFjLFdBQVcsY0FBYyxpQkFBaUIsaUJBQWlCLFNBQVMsZ0JBQWdCLFFBQVEsZ0JBQWdCLG9CQUFvQixvQkFBb0IsS0FBSyxNQUFNLE1BQU0sU0FBUyxLQUFLLE1BQU0sTUFBTSxLQUFLLFlBQVksQ0FBQztBQUMvMEUsUUFBTSxTQUFTLE9BQU8sQ0FBQyxVQUFVLGVBQWUsU0FBUyxZQUFZLFNBQVMsZ0JBQWdCLGVBQWUsY0FBYyxjQUFjLFNBQVMsT0FBTyxXQUFXLGdCQUFnQixZQUFZLFNBQVMsU0FBUyxVQUFVLFFBQVEsTUFBTSxXQUFXLFVBQVUsaUJBQWlCLFVBQVUsVUFBVSxrQkFBa0IsYUFBYSxZQUFZLGVBQWUsV0FBVyxXQUFXLGlCQUFpQixZQUFZLFlBQVksUUFBUSxZQUFZLFlBQVksY0FBYyxXQUFXLFVBQVUsVUFBVSxlQUFlLGlCQUFpQix3QkFBd0IsYUFBYSxhQUFhLGNBQWMsWUFBWSxrQkFBa0Isa0JBQWtCLGFBQWEsV0FBVyxTQUFTLE9BQU8sQ0FBQztBQUNucUIsUUFBTSxNQUFNLE9BQU8sQ0FBQyxjQUFjLFVBQVUsZUFBZSxhQUFhLGFBQWEsQ0FBQztBQUd0RixRQUFNLGdCQUFnQixLQUFLLDJCQUEyQjtBQUN0RCxRQUFNLFdBQVcsS0FBSyx1QkFBdUI7QUFDN0MsUUFBTSxjQUFjLEtBQUssZUFBZTtBQUN4QyxRQUFNLFlBQVksS0FBSyw4QkFBOEI7QUFDckQsUUFBTSxZQUFZLEtBQUssZ0JBQWdCO0FBQ3ZDLFFBQU0saUJBQWlCO0FBQUEsSUFBSztBQUFBO0FBQUEsRUFDNUI7QUFDQSxRQUFNLG9CQUFvQixLQUFLLHVCQUF1QjtBQUN0RCxRQUFNLGtCQUFrQjtBQUFBLElBQUs7QUFBQTtBQUFBLEVBQzdCO0FBQ0EsUUFBTSxlQUFlLEtBQUssU0FBUztBQUNuQyxRQUFNLGlCQUFpQixLQUFLLDBCQUEwQjtBQUV0RCxNQUFJLGNBQTJCLHVCQUFPLE9BQU87QUFBQSxJQUMzQyxXQUFXO0FBQUEsSUFDWDtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLEVBQ0YsQ0FBQztBQUlELFFBQU0sWUFBWTtBQUFBLElBQ2hCLFNBQVM7QUFBQSxJQUVULE1BQU07QUFBQTtBQUFBLElBTU4sd0JBQXdCO0FBQUEsSUFDeEIsU0FBUztBQUFBLElBQ1QsVUFBVTtBQUFBLEVBSVo7QUFDQSxRQUFNLFlBQVksU0FBU0MsYUFBWTtBQUNyQyxXQUFPLE9BQU8sV0FBVyxjQUFjLE9BQU87QUFBQSxFQUNoRDtBQVNBLFFBQU0sNEJBQTRCLFNBQVNDLDJCQUEwQixjQUFjLG1CQUFtQjtBQUNwRyxRQUFJLE9BQU8saUJBQWlCLFlBQVksT0FBTyxhQUFhLGlCQUFpQixZQUFZO0FBQ3ZGLGFBQU87QUFBQSxJQUNYO0FBSUUsUUFBSSxTQUFTO0FBQ2IsVUFBTSxZQUFZO0FBQ2xCLFFBQUkscUJBQXFCLGtCQUFrQixhQUFhLFNBQVMsR0FBRztBQUNsRSxlQUFTLGtCQUFrQixhQUFhLFNBQVM7QUFBQSxJQUNyRDtBQUNFLFVBQU0sYUFBYSxlQUFlLFNBQVMsTUFBTSxTQUFTO0FBQzFELFFBQUk7QUFDRixhQUFPLGFBQWEsYUFBYSxZQUFZO0FBQUEsUUFDM0MsV0FBV0MsT0FBTTtBQUNmLGlCQUFPQTtBQUFBLFFBQ1I7QUFBQSxRQUNELGdCQUFnQixXQUFXO0FBQ3pCLGlCQUFPO0FBQUEsUUFDZjtBQUFBLE1BQ0EsQ0FBSztBQUFBLElBQ0YsU0FBUSxHQUFHO0FBSVYsY0FBUSxLQUFLLHlCQUF5QixhQUFhLHdCQUF3QjtBQUMzRSxhQUFPO0FBQUEsSUFDWDtBQUFBLEVBQ0E7QUFDQSxRQUFNLGtCQUFrQixTQUFTQyxtQkFBa0I7QUFDakQsV0FBTztBQUFBLE1BQ0wseUJBQXlCLENBQUU7QUFBQSxNQUMzQix1QkFBdUIsQ0FBRTtBQUFBLE1BQ3pCLHdCQUF3QixDQUFFO0FBQUEsTUFDMUIsMEJBQTBCLENBQUU7QUFBQSxNQUM1Qix3QkFBd0IsQ0FBRTtBQUFBLE1BQzFCLHlCQUF5QixDQUFFO0FBQUEsTUFDM0IsdUJBQXVCLENBQUU7QUFBQSxNQUN6QixxQkFBcUIsQ0FBRTtBQUFBLE1BQ3ZCLHdCQUF3QixDQUFBO0FBQUEsSUFDekI7QUFBQSxFQUNIO0FBQ0EsV0FBUyxrQkFBa0I7QUFDekIsUUFBSUMsVUFBUyxVQUFVLFNBQVMsS0FBSyxVQUFVLENBQUMsTUFBTSxTQUFZLFVBQVUsQ0FBQyxJQUFJLFVBQVc7QUFDNUYsVUFBTSxZQUFZLFVBQVEsZ0JBQWdCLElBQUk7QUFDOUMsY0FBVSxVQUFVO0FBQ3BCLGNBQVUsVUFBVSxDQUFFO0FBQ3RCLFFBQUksQ0FBQ0EsV0FBVSxDQUFDQSxRQUFPLFlBQVlBLFFBQU8sU0FBUyxhQUFhLFVBQVUsWUFBWSxDQUFDQSxRQUFPLFNBQVM7QUFHckcsZ0JBQVUsY0FBYztBQUN4QixhQUFPO0FBQUEsSUFDWDtBQUNFLFFBQUk7QUFBQSxNQUNGO0FBQUEsSUFDSixJQUFNQTtBQUNKLFVBQU0sbUJBQW1CO0FBQ3pCLFVBQU0sZ0JBQWdCLGlCQUFpQjtBQUN2QyxVQUFNO0FBQUEsTUFDSjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBLGVBQWVBLFFBQU8sZ0JBQWdCQSxRQUFPO0FBQUEsTUFDN0M7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLElBQ0osSUFBTUE7QUFDSixVQUFNLG1CQUFtQixRQUFRO0FBQ2pDLFVBQU0sWUFBWSxhQUFhLGtCQUFrQixXQUFXO0FBQzVELFVBQU0sU0FBUyxhQUFhLGtCQUFrQixRQUFRO0FBQ3RELFVBQU0saUJBQWlCLGFBQWEsa0JBQWtCLGFBQWE7QUFDbkUsVUFBTSxnQkFBZ0IsYUFBYSxrQkFBa0IsWUFBWTtBQUNqRSxVQUFNLGdCQUFnQixhQUFhLGtCQUFrQixZQUFZO0FBT2pFLFFBQUksT0FBTyx3QkFBd0IsWUFBWTtBQUM3QyxZQUFNLFdBQVcsU0FBUyxjQUFjLFVBQVU7QUFDbEQsVUFBSSxTQUFTLFdBQVcsU0FBUyxRQUFRLGVBQWU7QUFDdEQsbUJBQVcsU0FBUyxRQUFRO0FBQUEsTUFDbEM7QUFBQSxJQUNBO0FBQ0UsUUFBSTtBQUNKLFFBQUksWUFBWTtBQUNoQixVQUFNO0FBQUEsTUFDSjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLElBQ0osSUFBTTtBQUNKLFVBQU07QUFBQSxNQUNKO0FBQUEsSUFDSixJQUFNO0FBQ0osUUFBSSxRQUFRLGdCQUFpQjtBQUk3QixjQUFVLGNBQWMsT0FBTyxZQUFZLGNBQWMsT0FBTyxrQkFBa0IsY0FBYyxrQkFBa0IsZUFBZSx1QkFBdUI7QUFDeEosVUFBTTtBQUFBLE1BQ0osZUFBQUM7QUFBQSxNQUNBLFVBQUFDO0FBQUEsTUFDQSxhQUFBQztBQUFBLE1BQ0EsV0FBQUM7QUFBQSxNQUNBLFdBQUFDO0FBQUEsTUFDQSxtQkFBQUM7QUFBQSxNQUNBLGlCQUFBQztBQUFBLE1BQ0EsZ0JBQUFDO0FBQUEsSUFDSixJQUFNO0FBQ0osUUFBSTtBQUFBLE1BQ0YsZ0JBQWdCO0FBQUEsSUFDcEIsSUFBTTtBQU1KLFFBQUksZUFBZTtBQUNuQixVQUFNLHVCQUF1QixTQUFTLENBQUUsR0FBRSxDQUFDLEdBQUcsUUFBUSxHQUFHLE9BQU8sR0FBRyxZQUFZLEdBQUcsVUFBVSxHQUFHLElBQUksQ0FBQztBQUVwRyxRQUFJLGVBQWU7QUFDbkIsVUFBTSx1QkFBdUIsU0FBUyxDQUFFLEdBQUUsQ0FBQyxHQUFHLE1BQU0sR0FBRyxLQUFLLEdBQUcsUUFBUSxHQUFHLEdBQUcsQ0FBQztBQU85RSxRQUFJLDBCQUEwQixPQUFPLEtBQUssT0FBTyxNQUFNO0FBQUEsTUFDckQsY0FBYztBQUFBLFFBQ1osVUFBVTtBQUFBLFFBQ1YsY0FBYztBQUFBLFFBQ2QsWUFBWTtBQUFBLFFBQ1osT0FBTztBQUFBLE1BQ1I7QUFBQSxNQUNELG9CQUFvQjtBQUFBLFFBQ2xCLFVBQVU7QUFBQSxRQUNWLGNBQWM7QUFBQSxRQUNkLFlBQVk7QUFBQSxRQUNaLE9BQU87QUFBQSxNQUNSO0FBQUEsTUFDRCxnQ0FBZ0M7QUFBQSxRQUM5QixVQUFVO0FBQUEsUUFDVixjQUFjO0FBQUEsUUFDZCxZQUFZO0FBQUEsUUFDWixPQUFPO0FBQUEsTUFDYjtBQUFBLElBQ0EsQ0FBRyxDQUFDO0FBRUYsUUFBSSxjQUFjO0FBRWxCLFFBQUksY0FBYztBQUVsQixRQUFJLGtCQUFrQjtBQUV0QixRQUFJLGtCQUFrQjtBQUV0QixRQUFJLDBCQUEwQjtBQUc5QixRQUFJLDJCQUEyQjtBQUkvQixRQUFJLHFCQUFxQjtBQUl6QixRQUFJLGVBQWU7QUFFbkIsUUFBSSxpQkFBaUI7QUFFckIsUUFBSSxhQUFhO0FBR2pCLFFBQUksYUFBYTtBQUtqQixRQUFJLGFBQWE7QUFHakIsUUFBSSxzQkFBc0I7QUFHMUIsUUFBSSxzQkFBc0I7QUFJMUIsUUFBSSxlQUFlO0FBY25CLFFBQUksdUJBQXVCO0FBQzNCLFVBQU0sOEJBQThCO0FBRXBDLFFBQUksZUFBZTtBQUduQixRQUFJLFdBQVc7QUFFZixRQUFJLGVBQWUsQ0FBRTtBQUVyQixRQUFJLGtCQUFrQjtBQUN0QixVQUFNLDBCQUEwQixTQUFTLENBQUUsR0FBRSxDQUFDLGtCQUFrQixTQUFTLFlBQVksUUFBUSxpQkFBaUIsUUFBUSxVQUFVLFFBQVEsTUFBTSxNQUFNLE1BQU0sTUFBTSxTQUFTLFdBQVcsWUFBWSxZQUFZLGFBQWEsVUFBVSxTQUFTLE9BQU8sWUFBWSxTQUFTLFNBQVMsU0FBUyxLQUFLLENBQUM7QUFFaFMsUUFBSSxnQkFBZ0I7QUFDcEIsVUFBTSx3QkFBd0IsU0FBUyxDQUFFLEdBQUUsQ0FBQyxTQUFTLFNBQVMsT0FBTyxVQUFVLFNBQVMsT0FBTyxDQUFDO0FBRWhHLFFBQUksc0JBQXNCO0FBQzFCLFVBQU0sOEJBQThCLFNBQVMsSUFBSSxDQUFDLE9BQU8sU0FBUyxPQUFPLE1BQU0sU0FBUyxRQUFRLFdBQVcsZUFBZSxRQUFRLFdBQVcsU0FBUyxTQUFTLFNBQVMsT0FBTyxDQUFDO0FBQ2hMLFVBQU0sbUJBQW1CO0FBQ3pCLFVBQU0sZ0JBQWdCO0FBQ3RCLFVBQU0saUJBQWlCO0FBRXZCLFFBQUksWUFBWTtBQUNoQixRQUFJLGlCQUFpQjtBQUVyQixRQUFJLHFCQUFxQjtBQUN6QixVQUFNLDZCQUE2QixTQUFTLElBQUksQ0FBQyxrQkFBa0IsZUFBZSxjQUFjLEdBQUcsY0FBYztBQUNqSCxRQUFJLGlDQUFpQyxTQUFTLENBQUEsR0FBSSxDQUFDLE1BQU0sTUFBTSxNQUFNLE1BQU0sT0FBTyxDQUFDO0FBQ25GLFFBQUksMEJBQTBCLFNBQVMsSUFBSSxDQUFDLGdCQUFnQixDQUFDO0FBSzdELFVBQU0sK0JBQStCLFNBQVMsQ0FBQSxHQUFJLENBQUMsU0FBUyxTQUFTLFFBQVEsS0FBSyxRQUFRLENBQUM7QUFFM0YsUUFBSSxvQkFBb0I7QUFDeEIsVUFBTSwrQkFBK0IsQ0FBQyx5QkFBeUIsV0FBVztBQUMxRSxVQUFNLDRCQUE0QjtBQUNsQyxRQUFJLG9CQUFvQjtBQUV4QixRQUFJLFNBQVM7QUFHYixVQUFNLGNBQWMsU0FBUyxjQUFjLE1BQU07QUFDakQsVUFBTSxvQkFBb0IsU0FBU0MsbUJBQWtCLFdBQVc7QUFDOUQsYUFBTyxxQkFBcUIsVUFBVSxxQkFBcUI7QUFBQSxJQUM1RDtBQU9ELFVBQU0sZUFBZSxTQUFTQyxnQkFBZTtBQUMzQyxVQUFJLE1BQU0sVUFBVSxTQUFTLEtBQUssVUFBVSxDQUFDLE1BQU0sU0FBWSxVQUFVLENBQUMsSUFBSSxDQUFFO0FBQ2hGLFVBQUksVUFBVSxXQUFXLEtBQUs7QUFDNUI7QUFBQSxNQUNOO0FBRUksVUFBSSxDQUFDLE9BQU8sT0FBTyxRQUFRLFVBQVU7QUFDbkMsY0FBTSxDQUFFO0FBQUEsTUFDZDtBQUVJLFlBQU0sTUFBTSxHQUFHO0FBQ2Y7QUFBQSxNQUVBLDZCQUE2QixRQUFRLElBQUksaUJBQWlCLE1BQU0sS0FBSyw0QkFBNEIsSUFBSTtBQUVyRywwQkFBb0Isc0JBQXNCLDBCQUEwQixpQkFBaUI7QUFFckYscUJBQWUscUJBQXFCLEtBQUssY0FBYyxJQUFJLFNBQVMsQ0FBRSxHQUFFLElBQUksY0FBYyxpQkFBaUIsSUFBSTtBQUMvRyxxQkFBZSxxQkFBcUIsS0FBSyxjQUFjLElBQUksU0FBUyxDQUFFLEdBQUUsSUFBSSxjQUFjLGlCQUFpQixJQUFJO0FBQy9HLDJCQUFxQixxQkFBcUIsS0FBSyxvQkFBb0IsSUFBSSxTQUFTLENBQUUsR0FBRSxJQUFJLG9CQUFvQixjQUFjLElBQUk7QUFDOUgsNEJBQXNCLHFCQUFxQixLQUFLLG1CQUFtQixJQUFJLFNBQVMsTUFBTSwyQkFBMkIsR0FBRyxJQUFJLG1CQUFtQixpQkFBaUIsSUFBSTtBQUNoSyxzQkFBZ0IscUJBQXFCLEtBQUssbUJBQW1CLElBQUksU0FBUyxNQUFNLHFCQUFxQixHQUFHLElBQUksbUJBQW1CLGlCQUFpQixJQUFJO0FBQ3BKLHdCQUFrQixxQkFBcUIsS0FBSyxpQkFBaUIsSUFBSSxTQUFTLENBQUUsR0FBRSxJQUFJLGlCQUFpQixpQkFBaUIsSUFBSTtBQUN4SCxvQkFBYyxxQkFBcUIsS0FBSyxhQUFhLElBQUksU0FBUyxDQUFFLEdBQUUsSUFBSSxhQUFhLGlCQUFpQixJQUFJLENBQUU7QUFDOUcsb0JBQWMscUJBQXFCLEtBQUssYUFBYSxJQUFJLFNBQVMsQ0FBRSxHQUFFLElBQUksYUFBYSxpQkFBaUIsSUFBSSxDQUFFO0FBQzlHLHFCQUFlLHFCQUFxQixLQUFLLGNBQWMsSUFBSSxJQUFJLGVBQWU7QUFDOUUsd0JBQWtCLElBQUksb0JBQW9CO0FBQzFDLHdCQUFrQixJQUFJLG9CQUFvQjtBQUMxQyxnQ0FBMEIsSUFBSSwyQkFBMkI7QUFDekQsaUNBQTJCLElBQUksNkJBQTZCO0FBQzVELDJCQUFxQixJQUFJLHNCQUFzQjtBQUMvQyxxQkFBZSxJQUFJLGlCQUFpQjtBQUNwQyx1QkFBaUIsSUFBSSxrQkFBa0I7QUFDdkMsbUJBQWEsSUFBSSxjQUFjO0FBQy9CLDRCQUFzQixJQUFJLHVCQUF1QjtBQUNqRCw0QkFBc0IsSUFBSSx1QkFBdUI7QUFDakQsbUJBQWEsSUFBSSxjQUFjO0FBQy9CLHFCQUFlLElBQUksaUJBQWlCO0FBQ3BDLDZCQUF1QixJQUFJLHdCQUF3QjtBQUNuRCxxQkFBZSxJQUFJLGlCQUFpQjtBQUNwQyxpQkFBVyxJQUFJLFlBQVk7QUFDM0IseUJBQW1CLElBQUksc0JBQXNCO0FBQzdDLGtCQUFZLElBQUksYUFBYTtBQUM3Qix1Q0FBaUMsSUFBSSxrQ0FBa0M7QUFDdkUsZ0NBQTBCLElBQUksMkJBQTJCO0FBQ3pELGdDQUEwQixJQUFJLDJCQUEyQixDQUFFO0FBQzNELFVBQUksSUFBSSwyQkFBMkIsa0JBQWtCLElBQUksd0JBQXdCLFlBQVksR0FBRztBQUM5RixnQ0FBd0IsZUFBZSxJQUFJLHdCQUF3QjtBQUFBLE1BQ3pFO0FBQ0ksVUFBSSxJQUFJLDJCQUEyQixrQkFBa0IsSUFBSSx3QkFBd0Isa0JBQWtCLEdBQUc7QUFDcEcsZ0NBQXdCLHFCQUFxQixJQUFJLHdCQUF3QjtBQUFBLE1BQy9FO0FBQ0ksVUFBSSxJQUFJLDJCQUEyQixPQUFPLElBQUksd0JBQXdCLG1DQUFtQyxXQUFXO0FBQ2xILGdDQUF3QixpQ0FBaUMsSUFBSSx3QkFBd0I7QUFBQSxNQUMzRjtBQUNJLFVBQUksb0JBQW9CO0FBQ3RCLDBCQUFrQjtBQUFBLE1BQ3hCO0FBQ0ksVUFBSSxxQkFBcUI7QUFDdkIscUJBQWE7QUFBQSxNQUNuQjtBQUVJLFVBQUksY0FBYztBQUNoQix1QkFBZSxTQUFTLENBQUUsR0FBRSxJQUFJO0FBQ2hDLHVCQUFlLENBQUU7QUFDakIsWUFBSSxhQUFhLFNBQVMsTUFBTTtBQUM5QixtQkFBUyxjQUFjLE1BQU07QUFDN0IsbUJBQVMsY0FBYyxJQUFJO0FBQUEsUUFDbkM7QUFDTSxZQUFJLGFBQWEsUUFBUSxNQUFNO0FBQzdCLG1CQUFTLGNBQWMsS0FBSztBQUM1QixtQkFBUyxjQUFjLEdBQUc7QUFDMUIsbUJBQVMsY0FBYyxHQUFHO0FBQUEsUUFDbEM7QUFDTSxZQUFJLGFBQWEsZUFBZSxNQUFNO0FBQ3BDLG1CQUFTLGNBQWMsVUFBVTtBQUNqQyxtQkFBUyxjQUFjLEdBQUc7QUFDMUIsbUJBQVMsY0FBYyxHQUFHO0FBQUEsUUFDbEM7QUFDTSxZQUFJLGFBQWEsV0FBVyxNQUFNO0FBQ2hDLG1CQUFTLGNBQWMsUUFBUTtBQUMvQixtQkFBUyxjQUFjLE1BQU07QUFDN0IsbUJBQVMsY0FBYyxHQUFHO0FBQUEsUUFDbEM7QUFBQSxNQUNBO0FBRUksVUFBSSxJQUFJLFVBQVU7QUFDaEIsWUFBSSxpQkFBaUIsc0JBQXNCO0FBQ3pDLHlCQUFlLE1BQU0sWUFBWTtBQUFBLFFBQ3pDO0FBQ00saUJBQVMsY0FBYyxJQUFJLFVBQVUsaUJBQWlCO0FBQUEsTUFDNUQ7QUFDSSxVQUFJLElBQUksVUFBVTtBQUNoQixZQUFJLGlCQUFpQixzQkFBc0I7QUFDekMseUJBQWUsTUFBTSxZQUFZO0FBQUEsUUFDekM7QUFDTSxpQkFBUyxjQUFjLElBQUksVUFBVSxpQkFBaUI7QUFBQSxNQUM1RDtBQUNJLFVBQUksSUFBSSxtQkFBbUI7QUFDekIsaUJBQVMscUJBQXFCLElBQUksbUJBQW1CLGlCQUFpQjtBQUFBLE1BQzVFO0FBQ0ksVUFBSSxJQUFJLGlCQUFpQjtBQUN2QixZQUFJLG9CQUFvQix5QkFBeUI7QUFDL0MsNEJBQWtCLE1BQU0sZUFBZTtBQUFBLFFBQy9DO0FBQ00saUJBQVMsaUJBQWlCLElBQUksaUJBQWlCLGlCQUFpQjtBQUFBLE1BQ3RFO0FBRUksVUFBSSxjQUFjO0FBQ2hCLHFCQUFhLE9BQU8sSUFBSTtBQUFBLE1BQzlCO0FBRUksVUFBSSxnQkFBZ0I7QUFDbEIsaUJBQVMsY0FBYyxDQUFDLFFBQVEsUUFBUSxNQUFNLENBQUM7QUFBQSxNQUNyRDtBQUVJLFVBQUksYUFBYSxPQUFPO0FBQ3RCLGlCQUFTLGNBQWMsQ0FBQyxPQUFPLENBQUM7QUFDaEMsZUFBTyxZQUFZO0FBQUEsTUFDekI7QUFDSSxVQUFJLElBQUksc0JBQXNCO0FBQzVCLFlBQUksT0FBTyxJQUFJLHFCQUFxQixlQUFlLFlBQVk7QUFDN0QsZ0JBQU0sZ0JBQWdCLDZFQUE2RTtBQUFBLFFBQzNHO0FBQ00sWUFBSSxPQUFPLElBQUkscUJBQXFCLG9CQUFvQixZQUFZO0FBQ2xFLGdCQUFNLGdCQUFnQixrRkFBa0Y7QUFBQSxRQUNoSDtBQUVNLDZCQUFxQixJQUFJO0FBRXpCLG9CQUFZLG1CQUFtQixXQUFXLEVBQUU7QUFBQSxNQUNsRCxPQUFXO0FBRUwsWUFBSSx1QkFBdUIsUUFBVztBQUNwQywrQkFBcUIsMEJBQTBCLGNBQWMsYUFBYTtBQUFBLFFBQ2xGO0FBRU0sWUFBSSx1QkFBdUIsUUFBUSxPQUFPLGNBQWMsVUFBVTtBQUNoRSxzQkFBWSxtQkFBbUIsV0FBVyxFQUFFO0FBQUEsUUFDcEQ7QUFBQSxNQUNBO0FBR0ksVUFBSSxRQUFRO0FBQ1YsZUFBTyxHQUFHO0FBQUEsTUFDaEI7QUFDSSxlQUFTO0FBQUEsSUFDVjtBQUlELFVBQU0sZUFBZSxTQUFTLElBQUksQ0FBQyxHQUFHLE9BQU8sR0FBRyxZQUFZLEdBQUcsYUFBYSxDQUFDO0FBQzdFLFVBQU0sa0JBQWtCLFNBQVMsQ0FBRSxHQUFFLENBQUMsR0FBRyxVQUFVLEdBQUcsZ0JBQWdCLENBQUM7QUFPdkUsVUFBTSx1QkFBdUIsU0FBU0Msc0JBQXFCLFNBQVM7QUFDbEUsVUFBSSxTQUFTLGNBQWMsT0FBTztBQUdsQyxVQUFJLENBQUMsVUFBVSxDQUFDLE9BQU8sU0FBUztBQUM5QixpQkFBUztBQUFBLFVBQ1AsY0FBYztBQUFBLFVBQ2QsU0FBUztBQUFBLFFBQ1Y7QUFBQSxNQUNQO0FBQ0ksWUFBTSxVQUFVLGtCQUFrQixRQUFRLE9BQU87QUFDakQsWUFBTSxnQkFBZ0Isa0JBQWtCLE9BQU8sT0FBTztBQUN0RCxVQUFJLENBQUMsbUJBQW1CLFFBQVEsWUFBWSxHQUFHO0FBQzdDLGVBQU87QUFBQSxNQUNiO0FBQ0ksVUFBSSxRQUFRLGlCQUFpQixlQUFlO0FBSTFDLFlBQUksT0FBTyxpQkFBaUIsZ0JBQWdCO0FBQzFDLGlCQUFPLFlBQVk7QUFBQSxRQUMzQjtBQUlNLFlBQUksT0FBTyxpQkFBaUIsa0JBQWtCO0FBQzVDLGlCQUFPLFlBQVksVUFBVSxrQkFBa0Isb0JBQW9CLCtCQUErQixhQUFhO0FBQUEsUUFDdkg7QUFHTSxlQUFPLFFBQVEsYUFBYSxPQUFPLENBQUM7QUFBQSxNQUMxQztBQUNJLFVBQUksUUFBUSxpQkFBaUIsa0JBQWtCO0FBSTdDLFlBQUksT0FBTyxpQkFBaUIsZ0JBQWdCO0FBQzFDLGlCQUFPLFlBQVk7QUFBQSxRQUMzQjtBQUdNLFlBQUksT0FBTyxpQkFBaUIsZUFBZTtBQUN6QyxpQkFBTyxZQUFZLFVBQVUsd0JBQXdCLGFBQWE7QUFBQSxRQUMxRTtBQUdNLGVBQU8sUUFBUSxnQkFBZ0IsT0FBTyxDQUFDO0FBQUEsTUFDN0M7QUFDSSxVQUFJLFFBQVEsaUJBQWlCLGdCQUFnQjtBQUkzQyxZQUFJLE9BQU8saUJBQWlCLGlCQUFpQixDQUFDLHdCQUF3QixhQUFhLEdBQUc7QUFDcEYsaUJBQU87QUFBQSxRQUNmO0FBQ00sWUFBSSxPQUFPLGlCQUFpQixvQkFBb0IsQ0FBQywrQkFBK0IsYUFBYSxHQUFHO0FBQzlGLGlCQUFPO0FBQUEsUUFDZjtBQUdNLGVBQU8sQ0FBQyxnQkFBZ0IsT0FBTyxNQUFNLDZCQUE2QixPQUFPLEtBQUssQ0FBQyxhQUFhLE9BQU87QUFBQSxNQUN6RztBQUVJLFVBQUksc0JBQXNCLDJCQUEyQixtQkFBbUIsUUFBUSxZQUFZLEdBQUc7QUFDN0YsZUFBTztBQUFBLE1BQ2I7QUFLSSxhQUFPO0FBQUEsSUFDUjtBQU1ELFVBQU0sZUFBZSxTQUFTQyxjQUFhLE1BQU07QUFDL0MsZ0JBQVUsVUFBVSxTQUFTO0FBQUEsUUFDM0IsU0FBUztBQUFBLE1BQ2YsQ0FBSztBQUNELFVBQUk7QUFFRixzQkFBYyxJQUFJLEVBQUUsWUFBWSxJQUFJO0FBQUEsTUFDckMsU0FBUSxHQUFHO0FBQ1YsZUFBTyxJQUFJO0FBQUEsTUFDakI7QUFBQSxJQUNHO0FBT0QsVUFBTSxtQkFBbUIsU0FBU0Msa0JBQWlCLE1BQU0sU0FBUztBQUNoRSxVQUFJO0FBQ0Ysa0JBQVUsVUFBVSxTQUFTO0FBQUEsVUFDM0IsV0FBVyxRQUFRLGlCQUFpQixJQUFJO0FBQUEsVUFDeEMsTUFBTTtBQUFBLFFBQ2QsQ0FBTztBQUFBLE1BQ0YsU0FBUSxHQUFHO0FBQ1Ysa0JBQVUsVUFBVSxTQUFTO0FBQUEsVUFDM0IsV0FBVztBQUFBLFVBQ1gsTUFBTTtBQUFBLFFBQ2QsQ0FBTztBQUFBLE1BQ1A7QUFDSSxjQUFRLGdCQUFnQixJQUFJO0FBRTVCLFVBQUksU0FBUyxNQUFNO0FBQ2pCLFlBQUksY0FBYyxxQkFBcUI7QUFDckMsY0FBSTtBQUNGLHlCQUFhLE9BQU87QUFBQSxVQUNyQixTQUFRLEdBQUc7QUFBQSxVQUFBO0FBQUEsUUFDcEIsT0FBYTtBQUNMLGNBQUk7QUFDRixvQkFBUSxhQUFhLE1BQU0sRUFBRTtBQUFBLFVBQzlCLFNBQVEsR0FBRztBQUFBLFVBQUE7QUFBQSxRQUNwQjtBQUFBLE1BQ0E7QUFBQSxJQUNHO0FBT0QsVUFBTSxnQkFBZ0IsU0FBU0MsZUFBYyxPQUFPO0FBRWxELFVBQUksTUFBTTtBQUNWLFVBQUksb0JBQW9CO0FBQ3hCLFVBQUksWUFBWTtBQUNkLGdCQUFRLHNCQUFzQjtBQUFBLE1BQ3BDLE9BQVc7QUFFTCxjQUFNLFVBQVUsWUFBWSxPQUFPLGFBQWE7QUFDaEQsNEJBQW9CLFdBQVcsUUFBUSxDQUFDO0FBQUEsTUFDOUM7QUFDSSxVQUFJLHNCQUFzQiwyQkFBMkIsY0FBYyxnQkFBZ0I7QUFFakYsZ0JBQVEsbUVBQW1FLFFBQVE7QUFBQSxNQUN6RjtBQUNJLFlBQU0sZUFBZSxxQkFBcUIsbUJBQW1CLFdBQVcsS0FBSyxJQUFJO0FBS2pGLFVBQUksY0FBYyxnQkFBZ0I7QUFDaEMsWUFBSTtBQUNGLGdCQUFNLElBQUksVUFBUyxFQUFHLGdCQUFnQixjQUFjLGlCQUFpQjtBQUFBLFFBQ3RFLFNBQVEsR0FBRztBQUFBLFFBQUE7QUFBQSxNQUNsQjtBQUVJLFVBQUksQ0FBQyxPQUFPLENBQUMsSUFBSSxpQkFBaUI7QUFDaEMsY0FBTSxlQUFlLGVBQWUsV0FBVyxZQUFZLElBQUk7QUFDL0QsWUFBSTtBQUNGLGNBQUksZ0JBQWdCLFlBQVksaUJBQWlCLFlBQVk7QUFBQSxRQUM5RCxTQUFRLEdBQUc7QUFBQSxRQUVsQjtBQUFBLE1BQ0E7QUFDSSxZQUFNLE9BQU8sSUFBSSxRQUFRLElBQUk7QUFDN0IsVUFBSSxTQUFTLG1CQUFtQjtBQUM5QixhQUFLLGFBQWEsU0FBUyxlQUFlLGlCQUFpQixHQUFHLEtBQUssV0FBVyxDQUFDLEtBQUssSUFBSTtBQUFBLE1BQzlGO0FBRUksVUFBSSxjQUFjLGdCQUFnQjtBQUNoQyxlQUFPLHFCQUFxQixLQUFLLEtBQUssaUJBQWlCLFNBQVMsTUFBTSxFQUFFLENBQUM7QUFBQSxNQUMvRTtBQUNJLGFBQU8saUJBQWlCLElBQUksa0JBQWtCO0FBQUEsSUFDL0M7QUFPRCxVQUFNLHNCQUFzQixTQUFTQyxxQkFBb0IsTUFBTTtBQUM3RCxhQUFPLG1CQUFtQjtBQUFBLFFBQUssS0FBSyxpQkFBaUI7QUFBQSxRQUFNO0FBQUE7QUFBQSxRQUUzRCxXQUFXLGVBQWUsV0FBVyxlQUFlLFdBQVcsWUFBWSxXQUFXLDhCQUE4QixXQUFXO0FBQUEsUUFBb0I7QUFBQSxNQUFJO0FBQUEsSUFDeEo7QUFPRCxVQUFNLGVBQWUsU0FBU0MsY0FBYSxTQUFTO0FBQ2xELGFBQU8sbUJBQW1CLG9CQUFvQixPQUFPLFFBQVEsYUFBYSxZQUFZLE9BQU8sUUFBUSxnQkFBZ0IsWUFBWSxPQUFPLFFBQVEsZ0JBQWdCLGNBQWMsRUFBRSxRQUFRLHNCQUFzQixpQkFBaUIsT0FBTyxRQUFRLG9CQUFvQixjQUFjLE9BQU8sUUFBUSxpQkFBaUIsY0FBYyxPQUFPLFFBQVEsaUJBQWlCLFlBQVksT0FBTyxRQUFRLGlCQUFpQixjQUFjLE9BQU8sUUFBUSxrQkFBa0I7QUFBQSxJQUMxYjtBQU9ELFVBQU0sVUFBVSxTQUFTQyxTQUFRLE9BQU87QUFDdEMsYUFBTyxPQUFPLFNBQVMsY0FBYyxpQkFBaUI7QUFBQSxJQUN2RDtBQUNELGFBQVMsY0FBY0MsUUFBTyxhQUFhLE1BQU07QUFDL0MsbUJBQWFBLFFBQU8sVUFBUTtBQUMxQixhQUFLLEtBQUssV0FBVyxhQUFhLE1BQU0sTUFBTTtBQUFBLE1BQ3BELENBQUs7QUFBQSxJQUNMO0FBVUUsVUFBTSxvQkFBb0IsU0FBU0MsbUJBQWtCLGFBQWE7QUFDaEUsVUFBSSxVQUFVO0FBRWQsb0JBQWMsTUFBTSx3QkFBd0IsYUFBYSxJQUFJO0FBRTdELFVBQUksYUFBYSxXQUFXLEdBQUc7QUFDN0IscUJBQWEsV0FBVztBQUN4QixlQUFPO0FBQUEsTUFDYjtBQUVJLFlBQU0sVUFBVSxrQkFBa0IsWUFBWSxRQUFRO0FBRXRELG9CQUFjLE1BQU0scUJBQXFCLGFBQWE7QUFBQSxRQUNwRDtBQUFBLFFBQ0EsYUFBYTtBQUFBLE1BQ25CLENBQUs7QUFFRCxVQUFJLFlBQVksY0FBZSxLQUFJLENBQUMsUUFBUSxZQUFZLGlCQUFpQixLQUFLLFdBQVcsWUFBWSxZQUFZLFNBQVMsS0FBSyxXQUFXLFlBQVksWUFBWSxXQUFXLEdBQUc7QUFDOUsscUJBQWEsV0FBVztBQUN4QixlQUFPO0FBQUEsTUFDYjtBQUVJLFVBQUksWUFBWSxhQUFhLFVBQVUsd0JBQXdCO0FBQzdELHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLGdCQUFnQixZQUFZLGFBQWEsVUFBVSxXQUFXLFdBQVcsV0FBVyxZQUFZLElBQUksR0FBRztBQUN6RyxxQkFBYSxXQUFXO0FBQ3hCLGVBQU87QUFBQSxNQUNiO0FBRUksVUFBSSxDQUFDLGFBQWEsT0FBTyxLQUFLLFlBQVksT0FBTyxHQUFHO0FBRWxELFlBQUksQ0FBQyxZQUFZLE9BQU8sS0FBSyxzQkFBc0IsT0FBTyxHQUFHO0FBQzNELGNBQUksd0JBQXdCLHdCQUF3QixVQUFVLFdBQVcsd0JBQXdCLGNBQWMsT0FBTyxHQUFHO0FBQ3ZILG1CQUFPO0FBQUEsVUFDakI7QUFDUSxjQUFJLHdCQUF3Qix3QkFBd0IsWUFBWSx3QkFBd0IsYUFBYSxPQUFPLEdBQUc7QUFDN0csbUJBQU87QUFBQSxVQUNqQjtBQUFBLFFBQ0E7QUFFTSxZQUFJLGdCQUFnQixDQUFDLGdCQUFnQixPQUFPLEdBQUc7QUFDN0MsZ0JBQU0sYUFBYSxjQUFjLFdBQVcsS0FBSyxZQUFZO0FBQzdELGdCQUFNLGFBQWEsY0FBYyxXQUFXLEtBQUssWUFBWTtBQUM3RCxjQUFJLGNBQWMsWUFBWTtBQUM1QixrQkFBTSxhQUFhLFdBQVc7QUFDOUIscUJBQVMsSUFBSSxhQUFhLEdBQUcsS0FBSyxHQUFHLEVBQUUsR0FBRztBQUN4QyxvQkFBTSxhQUFhLFVBQVUsV0FBVyxDQUFDLEdBQUcsSUFBSTtBQUNoRCx5QkFBVyxrQkFBa0IsWUFBWSxrQkFBa0IsS0FBSztBQUNoRSx5QkFBVyxhQUFhLFlBQVksZUFBZSxXQUFXLENBQUM7QUFBQSxZQUMzRTtBQUFBLFVBQ0E7QUFBQSxRQUNBO0FBQ00scUJBQWEsV0FBVztBQUN4QixlQUFPO0FBQUEsTUFDYjtBQUVJLFVBQUksdUJBQXVCLFdBQVcsQ0FBQyxxQkFBcUIsV0FBVyxHQUFHO0FBQ3hFLHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxXQUFLLFlBQVksY0FBYyxZQUFZLGFBQWEsWUFBWSxlQUFlLFdBQVcsK0JBQStCLFlBQVksU0FBUyxHQUFHO0FBQ25KLHFCQUFhLFdBQVc7QUFDeEIsZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLHNCQUFzQixZQUFZLGFBQWEsVUFBVSxNQUFNO0FBRWpFLGtCQUFVLFlBQVk7QUFDdEIscUJBQWEsQ0FBQ2xCLGdCQUFlQyxXQUFVQyxZQUFXLEdBQUcsVUFBUTtBQUMzRCxvQkFBVSxjQUFjLFNBQVMsTUFBTSxHQUFHO0FBQUEsUUFDbEQsQ0FBTztBQUNELFlBQUksWUFBWSxnQkFBZ0IsU0FBUztBQUN2QyxvQkFBVSxVQUFVLFNBQVM7QUFBQSxZQUMzQixTQUFTLFlBQVksVUFBUztBQUFBLFVBQ3hDLENBQVM7QUFDRCxzQkFBWSxjQUFjO0FBQUEsUUFDbEM7QUFBQSxNQUNBO0FBRUksb0JBQWMsTUFBTSx1QkFBdUIsYUFBYSxJQUFJO0FBQzVELGFBQU87QUFBQSxJQUNSO0FBVUQsVUFBTSxvQkFBb0IsU0FBU2lCLG1CQUFrQixPQUFPLFFBQVEsT0FBTztBQUV6RSxVQUFJLGlCQUFpQixXQUFXLFFBQVEsV0FBVyxZQUFZLFNBQVMsWUFBWSxTQUFTLGNBQWM7QUFDekcsZUFBTztBQUFBLE1BQ2I7QUFLSSxVQUFJLG1CQUFtQixDQUFDLFlBQVksTUFBTSxLQUFLLFdBQVdoQixZQUFXLE1BQU0sRUFBRztBQUFBLGVBQVcsbUJBQW1CLFdBQVdDLFlBQVcsTUFBTSxFQUFHO0FBQUEsZUFBVyxDQUFDLGFBQWEsTUFBTSxLQUFLLFlBQVksTUFBTSxHQUFHO0FBQ2xNO0FBQUE7QUFBQTtBQUFBO0FBQUEsVUFJQSxzQkFBc0IsS0FBSyxNQUFNLHdCQUF3Qix3QkFBd0IsVUFBVSxXQUFXLHdCQUF3QixjQUFjLEtBQUssS0FBSyx3QkFBd0Isd0JBQXdCLFlBQVksd0JBQXdCLGFBQWEsS0FBSyxPQUFPLHdCQUF3Qiw4QkFBOEIsVUFBVSxXQUFXLHdCQUF3QixvQkFBb0IsTUFBTSxLQUFLLHdCQUF3Qiw4QkFBOEIsWUFBWSx3QkFBd0IsbUJBQW1CLE1BQU07QUFBQTtBQUFBLFVBR3hmLFdBQVcsUUFBUSx3QkFBd0IsbUNBQW1DLHdCQUF3Qix3QkFBd0IsVUFBVSxXQUFXLHdCQUF3QixjQUFjLEtBQUssS0FBSyx3QkFBd0Isd0JBQXdCLFlBQVksd0JBQXdCLGFBQWEsS0FBSztBQUFBLFNBQUk7QUFBQSxhQUFPO0FBQ2xULGlCQUFPO0FBQUEsUUFDZjtBQUFBLE1BRUEsV0FBZSxvQkFBb0IsTUFBTSxFQUFHO0FBQUEsZUFBVyxXQUFXLGtCQUFrQixjQUFjLE9BQU9FLGtCQUFpQixFQUFFLENBQUMsRUFBRztBQUFBLGdCQUFZLFdBQVcsU0FBUyxXQUFXLGdCQUFnQixXQUFXLFdBQVcsVUFBVSxZQUFZLGNBQWMsT0FBTyxPQUFPLE1BQU0sS0FBSyxjQUFjLEtBQUssRUFBRztBQUFBLGVBQVcsMkJBQTJCLENBQUMsV0FBV0Qsb0JBQW1CLGNBQWMsT0FBT0Msa0JBQWlCLEVBQUUsQ0FBQyxFQUFHO0FBQUEsZUFBVyxPQUFPO0FBQ2phLGVBQU87QUFBQSxNQUNiLE1BQVc7QUFDUCxhQUFPO0FBQUEsSUFDUjtBQVNELFVBQU0sd0JBQXdCLFNBQVNjLHVCQUFzQixTQUFTO0FBQ3BFLGFBQU8sWUFBWSxvQkFBb0IsWUFBWSxTQUFTYixlQUFjO0FBQUEsSUFDM0U7QUFXRCxVQUFNLHNCQUFzQixTQUFTYyxxQkFBb0IsYUFBYTtBQUVwRSxvQkFBYyxNQUFNLDBCQUEwQixhQUFhLElBQUk7QUFDL0QsWUFBTTtBQUFBLFFBQ0o7QUFBQSxNQUNOLElBQVE7QUFFSixVQUFJLENBQUMsY0FBYyxhQUFhLFdBQVcsR0FBRztBQUM1QztBQUFBLE1BQ047QUFDSSxZQUFNLFlBQVk7QUFBQSxRQUNoQixVQUFVO0FBQUEsUUFDVixXQUFXO0FBQUEsUUFDWCxVQUFVO0FBQUEsUUFDVixtQkFBbUI7QUFBQSxRQUNuQixlQUFlO0FBQUEsTUFDaEI7QUFDRCxVQUFJLElBQUksV0FBVztBQUVuQixhQUFPLEtBQUs7QUFDVixjQUFNLE9BQU8sV0FBVyxDQUFDO0FBQ3pCLGNBQU07QUFBQSxVQUNKO0FBQUEsVUFDQTtBQUFBLFVBQ0EsT0FBTztBQUFBLFFBQ2YsSUFBVTtBQUNKLGNBQU0sU0FBUyxrQkFBa0IsSUFBSTtBQUNyQyxZQUFJLFFBQVEsU0FBUyxVQUFVLFlBQVksV0FBVyxTQUFTO0FBRS9ELGtCQUFVLFdBQVc7QUFDckIsa0JBQVUsWUFBWTtBQUN0QixrQkFBVSxXQUFXO0FBQ3JCLGtCQUFVLGdCQUFnQjtBQUMxQixzQkFBYyxNQUFNLHVCQUF1QixhQUFhLFNBQVM7QUFDakUsZ0JBQVEsVUFBVTtBQUlsQixZQUFJLHlCQUF5QixXQUFXLFFBQVEsV0FBVyxTQUFTO0FBRWxFLDJCQUFpQixNQUFNLFdBQVc7QUFFbEMsa0JBQVEsOEJBQThCO0FBQUEsUUFDOUM7QUFFTSxZQUFJLGdCQUFnQixXQUFXLGlDQUFpQyxLQUFLLEdBQUc7QUFDdEUsMkJBQWlCLE1BQU0sV0FBVztBQUNsQztBQUFBLFFBQ1I7QUFFTSxZQUFJLFVBQVUsZUFBZTtBQUMzQjtBQUFBLFFBQ1I7QUFFTSx5QkFBaUIsTUFBTSxXQUFXO0FBRWxDLFlBQUksQ0FBQyxVQUFVLFVBQVU7QUFDdkI7QUFBQSxRQUNSO0FBRU0sWUFBSSxDQUFDLDRCQUE0QixXQUFXLFFBQVEsS0FBSyxHQUFHO0FBQzFELDJCQUFpQixNQUFNLFdBQVc7QUFDbEM7QUFBQSxRQUNSO0FBRU0sWUFBSSxvQkFBb0I7QUFDdEIsdUJBQWEsQ0FBQ3JCLGdCQUFlQyxXQUFVQyxZQUFXLEdBQUcsVUFBUTtBQUMzRCxvQkFBUSxjQUFjLE9BQU8sTUFBTSxHQUFHO0FBQUEsVUFDaEQsQ0FBUztBQUFBLFFBQ1Q7QUFFTSxjQUFNLFFBQVEsa0JBQWtCLFlBQVksUUFBUTtBQUNwRCxZQUFJLENBQUMsa0JBQWtCLE9BQU8sUUFBUSxLQUFLLEdBQUc7QUFDNUM7QUFBQSxRQUNSO0FBRU0sWUFBSSxzQkFBc0IsT0FBTyxpQkFBaUIsWUFBWSxPQUFPLGFBQWEscUJBQXFCLFlBQVk7QUFDakgsY0FBSSxhQUFjO0FBQUEsZUFBTztBQUN2QixvQkFBUSxhQUFhLGlCQUFpQixPQUFPLE1BQU0sR0FBQztBQUFBLGNBQ2xELEtBQUssZUFDSDtBQUNFLHdCQUFRLG1CQUFtQixXQUFXLEtBQUs7QUFDM0M7QUFBQSxjQUNoQjtBQUFBLGNBQ1ksS0FBSyxvQkFDSDtBQUNFLHdCQUFRLG1CQUFtQixnQkFBZ0IsS0FBSztBQUNoRDtBQUFBLGNBQ2hCO0FBQUEsWUFDQTtBQUFBLFVBQ0E7QUFBQSxRQUNBO0FBRU0sWUFBSTtBQUNGLGNBQUksY0FBYztBQUNoQix3QkFBWSxlQUFlLGNBQWMsTUFBTSxLQUFLO0FBQUEsVUFDOUQsT0FBZTtBQUVMLHdCQUFZLGFBQWEsTUFBTSxLQUFLO0FBQUEsVUFDOUM7QUFDUSxjQUFJLGFBQWEsV0FBVyxHQUFHO0FBQzdCLHlCQUFhLFdBQVc7QUFBQSxVQUNsQyxPQUFlO0FBQ0wscUJBQVMsVUFBVSxPQUFPO0FBQUEsVUFDcEM7QUFBQSxRQUNPLFNBQVEsR0FBRztBQUFBLFFBQUE7QUFBQSxNQUNsQjtBQUVJLG9CQUFjLE1BQU0seUJBQXlCLGFBQWEsSUFBSTtBQUFBLElBQy9EO0FBTUQsVUFBTSxxQkFBcUIsU0FBU29CLG9CQUFtQixVQUFVO0FBQy9ELFVBQUksYUFBYTtBQUNqQixZQUFNLGlCQUFpQixvQkFBb0IsUUFBUTtBQUVuRCxvQkFBYyxNQUFNLHlCQUF5QixVQUFVLElBQUk7QUFDM0QsYUFBTyxhQUFhLGVBQWUsWUFBWTtBQUU3QyxzQkFBYyxNQUFNLHdCQUF3QixZQUFZLElBQUk7QUFFNUQsMEJBQWtCLFVBQVU7QUFFNUIsNEJBQW9CLFVBQVU7QUFFOUIsWUFBSSxXQUFXLG1CQUFtQixrQkFBa0I7QUFDbEQsVUFBQUEsb0JBQW1CLFdBQVcsT0FBTztBQUFBLFFBQzdDO0FBQUEsTUFDQTtBQUVJLG9CQUFjLE1BQU0sd0JBQXdCLFVBQVUsSUFBSTtBQUFBLElBQzNEO0FBRUQsY0FBVSxXQUFXLFNBQVUsT0FBTztBQUNwQyxVQUFJLE1BQU0sVUFBVSxTQUFTLEtBQUssVUFBVSxDQUFDLE1BQU0sU0FBWSxVQUFVLENBQUMsSUFBSSxDQUFFO0FBQ2hGLFVBQUksT0FBTztBQUNYLFVBQUksZUFBZTtBQUNuQixVQUFJLGNBQWM7QUFDbEIsVUFBSSxhQUFhO0FBSWpCLHVCQUFpQixDQUFDO0FBQ2xCLFVBQUksZ0JBQWdCO0FBQ2xCLGdCQUFRO0FBQUEsTUFDZDtBQUVJLFVBQUksT0FBTyxVQUFVLFlBQVksQ0FBQyxRQUFRLEtBQUssR0FBRztBQUNoRCxZQUFJLE9BQU8sTUFBTSxhQUFhLFlBQVk7QUFDeEMsa0JBQVEsTUFBTSxTQUFVO0FBQ3hCLGNBQUksT0FBTyxVQUFVLFVBQVU7QUFDN0Isa0JBQU0sZ0JBQWdCLGlDQUFpQztBQUFBLFVBQ2pFO0FBQUEsUUFDQSxPQUFhO0FBQ0wsZ0JBQU0sZ0JBQWdCLDRCQUE0QjtBQUFBLFFBQzFEO0FBQUEsTUFDQTtBQUVJLFVBQUksQ0FBQyxVQUFVLGFBQWE7QUFDMUIsZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLENBQUMsWUFBWTtBQUNmLHFCQUFhLEdBQUc7QUFBQSxNQUN0QjtBQUVJLGdCQUFVLFVBQVUsQ0FBRTtBQUV0QixVQUFJLE9BQU8sVUFBVSxVQUFVO0FBQzdCLG1CQUFXO0FBQUEsTUFDakI7QUFDSSxVQUFJLFVBQVU7QUFFWixZQUFJLE1BQU0sVUFBVTtBQUNsQixnQkFBTSxVQUFVLGtCQUFrQixNQUFNLFFBQVE7QUFDaEQsY0FBSSxDQUFDLGFBQWEsT0FBTyxLQUFLLFlBQVksT0FBTyxHQUFHO0FBQ2xELGtCQUFNLGdCQUFnQix5REFBeUQ7QUFBQSxVQUN6RjtBQUFBLFFBQ0E7QUFBQSxNQUNBLFdBQWUsaUJBQWlCLE1BQU07QUFHaEMsZUFBTyxjQUFjLFNBQVM7QUFDOUIsdUJBQWUsS0FBSyxjQUFjLFdBQVcsT0FBTyxJQUFJO0FBQ3hELFlBQUksYUFBYSxhQUFhLFVBQVUsV0FBVyxhQUFhLGFBQWEsUUFBUTtBQUVuRixpQkFBTztBQUFBLFFBQ2YsV0FBaUIsYUFBYSxhQUFhLFFBQVE7QUFDM0MsaUJBQU87QUFBQSxRQUNmLE9BQWE7QUFFTCxlQUFLLFlBQVksWUFBWTtBQUFBLFFBQ3JDO0FBQUEsTUFDQSxPQUFXO0FBRUwsWUFBSSxDQUFDLGNBQWMsQ0FBQyxzQkFBc0IsQ0FBQztBQUFBLFFBRTNDLE1BQU0sUUFBUSxHQUFHLE1BQU0sSUFBSTtBQUN6QixpQkFBTyxzQkFBc0Isc0JBQXNCLG1CQUFtQixXQUFXLEtBQUssSUFBSTtBQUFBLFFBQ2xHO0FBRU0sZUFBTyxjQUFjLEtBQUs7QUFFMUIsWUFBSSxDQUFDLE1BQU07QUFDVCxpQkFBTyxhQUFhLE9BQU8sc0JBQXNCLFlBQVk7QUFBQSxRQUNyRTtBQUFBLE1BQ0E7QUFFSSxVQUFJLFFBQVEsWUFBWTtBQUN0QixxQkFBYSxLQUFLLFVBQVU7QUFBQSxNQUNsQztBQUVJLFlBQU0sZUFBZSxvQkFBb0IsV0FBVyxRQUFRLElBQUk7QUFFaEUsYUFBTyxjQUFjLGFBQWEsWUFBWTtBQUU1QywwQkFBa0IsV0FBVztBQUU3Qiw0QkFBb0IsV0FBVztBQUUvQixZQUFJLFlBQVksbUJBQW1CLGtCQUFrQjtBQUNuRCw2QkFBbUIsWUFBWSxPQUFPO0FBQUEsUUFDOUM7QUFBQSxNQUNBO0FBRUksVUFBSSxVQUFVO0FBQ1osZUFBTztBQUFBLE1BQ2I7QUFFSSxVQUFJLFlBQVk7QUFDZCxZQUFJLHFCQUFxQjtBQUN2Qix1QkFBYSx1QkFBdUIsS0FBSyxLQUFLLGFBQWE7QUFDM0QsaUJBQU8sS0FBSyxZQUFZO0FBRXRCLHVCQUFXLFlBQVksS0FBSyxVQUFVO0FBQUEsVUFDaEQ7QUFBQSxRQUNBLE9BQWE7QUFDTCx1QkFBYTtBQUFBLFFBQ3JCO0FBQ00sWUFBSSxhQUFhLGNBQWMsYUFBYSxnQkFBZ0I7QUFRMUQsdUJBQWEsV0FBVyxLQUFLLGtCQUFrQixZQUFZLElBQUk7QUFBQSxRQUN2RTtBQUNNLGVBQU87QUFBQSxNQUNiO0FBQ0ksVUFBSSxpQkFBaUIsaUJBQWlCLEtBQUssWUFBWSxLQUFLO0FBRTVELFVBQUksa0JBQWtCLGFBQWEsVUFBVSxLQUFLLEtBQUssaUJBQWlCLEtBQUssY0FBYyxXQUFXLEtBQUssY0FBYyxRQUFRLFFBQVEsV0FBVyxjQUFjLEtBQUssY0FBYyxRQUFRLElBQUksR0FBRztBQUNsTSx5QkFBaUIsZUFBZSxLQUFLLGNBQWMsUUFBUSxPQUFPLFFBQVE7QUFBQSxNQUNoRjtBQUVJLFVBQUksb0JBQW9CO0FBQ3RCLHFCQUFhLENBQUN0QixnQkFBZUMsV0FBVUMsWUFBVyxHQUFHLFVBQVE7QUFDM0QsMkJBQWlCLGNBQWMsZ0JBQWdCLE1BQU0sR0FBRztBQUFBLFFBQ2hFLENBQU87QUFBQSxNQUNQO0FBQ0ksYUFBTyxzQkFBc0Isc0JBQXNCLG1CQUFtQixXQUFXLGNBQWMsSUFBSTtBQUFBLElBQ3BHO0FBQ0QsY0FBVSxZQUFZLFdBQVk7QUFDaEMsVUFBSSxNQUFNLFVBQVUsU0FBUyxLQUFLLFVBQVUsQ0FBQyxNQUFNLFNBQVksVUFBVSxDQUFDLElBQUksQ0FBRTtBQUNoRixtQkFBYSxHQUFHO0FBQ2hCLG1CQUFhO0FBQUEsSUFDZDtBQUNELGNBQVUsY0FBYyxXQUFZO0FBQ2xDLGVBQVM7QUFDVCxtQkFBYTtBQUFBLElBQ2Q7QUFDRCxjQUFVLG1CQUFtQixTQUFVLEtBQUssTUFBTSxPQUFPO0FBRXZELFVBQUksQ0FBQyxRQUFRO0FBQ1gscUJBQWEsQ0FBQSxDQUFFO0FBQUEsTUFDckI7QUFDSSxZQUFNLFFBQVEsa0JBQWtCLEdBQUc7QUFDbkMsWUFBTSxTQUFTLGtCQUFrQixJQUFJO0FBQ3JDLGFBQU8sa0JBQWtCLE9BQU8sUUFBUSxLQUFLO0FBQUEsSUFDOUM7QUFDRCxjQUFVLFVBQVUsU0FBVSxZQUFZLGNBQWM7QUFDdEQsVUFBSSxPQUFPLGlCQUFpQixZQUFZO0FBQ3RDO0FBQUEsTUFDTjtBQUNJLGdCQUFVLE1BQU0sVUFBVSxHQUFHLFlBQVk7QUFBQSxJQUMxQztBQUNELGNBQVUsYUFBYSxTQUFVLFlBQVksY0FBYztBQUN6RCxVQUFJLGlCQUFpQixRQUFXO0FBQzlCLGNBQU0sUUFBUSxpQkFBaUIsTUFBTSxVQUFVLEdBQUcsWUFBWTtBQUM5RCxlQUFPLFVBQVUsS0FBSyxTQUFZLFlBQVksTUFBTSxVQUFVLEdBQUcsT0FBTyxDQUFDLEVBQUUsQ0FBQztBQUFBLE1BQ2xGO0FBQ0ksYUFBTyxTQUFTLE1BQU0sVUFBVSxDQUFDO0FBQUEsSUFDbEM7QUFDRCxjQUFVLGNBQWMsU0FBVSxZQUFZO0FBQzVDLFlBQU0sVUFBVSxJQUFJLENBQUU7QUFBQSxJQUN2QjtBQUNELGNBQVUsaUJBQWlCLFdBQVk7QUFDckMsY0FBUSxnQkFBaUI7QUFBQSxJQUMxQjtBQUNELFdBQU87QUFBQSxFQUNUO0FBQ0EsTUFBSSxTQUFTLGdCQUFpQjtBQzF5QzlCLFFBQU0sMkJBQTJCLENBQUMsWUFBMEI7QUFFMUQsVUFBTSxRQUFRLFFBQVEsU0FBUyxRQUFRLFdBQVc7QUFFM0MsV0FBQTtBQUFBLE1BQ0wsSUFBSSxRQUFRO0FBQUEsTUFDWixTQUFTLFFBQVE7QUFBQSxNQUNqQjtBQUFBO0FBQUEsTUFDQSxTQUFTLFFBQVE7QUFBQSxNQUNqQixVQUFVLFFBQVE7QUFBQSxNQUNsQixNQUFNLFFBQVEsUUFBUTtBQUFBLE1BQ3RCLFlBQVksUUFBUSxjQUFjO0FBQUEsSUFDcEM7QUFBQSxFQUNGO0FBa0JPLFFBQU0saUJBQWlCO0FBQUE7QUFBQSxJQUU1QixNQUFNLGdCQUFvQztBQUN4QyxZQUFNLGNBQWM7QUFDcEIsWUFBTSxjQUFjO0FBQ3BCLFVBQUksVUFBVTtBQUVkLGFBQU8sVUFBVSxhQUFhO0FBQ3hCLFlBQUE7QUFDSSxnQkFBQSxZQUFZLE1BQU0sYUFBYTtBQUNqQyxjQUFBLENBQUMsVUFBVSxPQUFPO0FBQ2Qsa0JBQUEsSUFBSSxNQUFNLHlCQUF5QjtBQUFBLFVBQUE7QUFHbkMsa0JBQUE7QUFBQSxZQUNOLHFEQUNFLFVBQVUsQ0FDWixJQUFJLFdBQVc7QUFBQSxVQUNqQjtBQUNBLGdCQUFNLFdBQVcsTUFBTSxNQUFNLEdBQUcsT0FBTyxPQUFPLGlCQUFpQjtBQUFBLFlBQzdELFNBQVM7QUFBQSxjQUNQLGVBQWUsVUFBVSxVQUFVLEtBQUs7QUFBQSxjQUN4QyxpQkFBaUI7QUFBQSxjQUNqQixnQkFBZ0I7QUFBQSxjQUNoQixRQUFRO0FBQUEsWUFDVjtBQUFBLFlBQ0EsYUFBYTtBQUFBLFlBQ2IsT0FBTztBQUFBLFlBQ1AsTUFBTTtBQUFBLFVBQUEsQ0FDUDtBQUVHLGNBQUEsQ0FBQyxTQUFTLElBQUk7QUFDaEIsa0JBQU0sSUFBSSxNQUFNLDZCQUE2QixTQUFTLFVBQVUsRUFBRTtBQUFBLFVBQUE7QUFHOUQsZ0JBQUEsV0FBVyxNQUFNLFNBQVMsS0FBSztBQUMvQixnQkFBQSxvQkFBb0IsU0FBUyxJQUFJLHdCQUF3QjtBQUcvRCxnQkFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLEVBQUUsVUFBVSxtQkFBbUI7QUFDdEQsa0JBQUE7QUFBQSxZQUNOO0FBQUEsWUFDQSxrQkFBa0I7QUFBQSxVQUNwQjtBQUVPLGlCQUFBO0FBQUEsaUJBQ0EsT0FBTztBQUNkO0FBQ1Esa0JBQUE7QUFBQSxZQUNOLCtDQUErQyxPQUFPLElBQUksV0FBVztBQUFBLFlBQ3JFO0FBQUEsVUFDRjtBQUdBLGNBQUksaUJBQWlCLGFBQWEsTUFBTSxZQUFZLG1CQUFtQjtBQUM3RCxvQkFBQTtBQUFBLGNBQ047QUFBQSxZQUNGO0FBQ1Esb0JBQUE7QUFBQSxjQUNOO0FBQUEsWUFDRjtBQUNRLG9CQUFBO0FBQUEsY0FDTjtBQUFBLFlBQ0Y7QUFDUSxvQkFBQTtBQUFBLGNBQ047QUFBQSxZQUNGO0FBQUEsVUFBQTtBQUlGLGNBQUksV0FBVyxhQUFhO0FBQ2xCLG9CQUFBO0FBQUEsY0FDTjtBQUFBLFlBQ0Y7QUFHSSxnQkFBQTtBQUNJLG9CQUFBLEVBQUUsV0FBVyxPQUFPLE1BQU0sT0FBTyxRQUFRLE1BQU07QUFBQSxnQkFDbkQ7QUFBQSxjQUNGO0FBQ1Esc0JBQUE7QUFBQSxnQkFDTjtBQUFBLGdCQUNBLFNBQVM7QUFBQSxjQUNYO0FBQ08scUJBQUE7QUFBQSxxQkFDQSxjQUFjO0FBQ2Isc0JBQUE7QUFBQSxnQkFDTjtBQUFBLGdCQUNBO0FBQUEsY0FDRjtBQUNBLHFCQUFPLENBQUM7QUFBQSxZQUFBO0FBQUEsVUFDVjtBQUlGLGdCQUFNLElBQUk7QUFBQSxZQUFRLENBQUMsWUFDakIsV0FBVyxTQUFTLGNBQWMsS0FBSyxJQUFJLEdBQUcsVUFBVSxDQUFDLENBQUM7QUFBQSxVQUM1RDtBQUFBLFFBQUE7QUFBQSxNQUNGO0FBSUYsYUFBTyxDQUFDO0FBQUEsSUFDVjtBQUFBO0FBQUEsSUFHQSxNQUFNLGNBQWMsYUFBb0Q7QUFDdEUsWUFBTSxjQUFjO0FBQ3BCLFlBQU0sY0FBYztBQUNwQixVQUFJLFVBQVU7QUFFZCxhQUFPLFVBQVUsYUFBYTtBQUN4QixZQUFBO0FBQ0ksZ0JBQUEsWUFBWSxNQUFNLGFBQWE7QUFDakMsY0FBQSxDQUFDLFVBQVUsT0FBTztBQUNkLGtCQUFBLElBQUksTUFBTSx5QkFBeUI7QUFBQSxVQUFBO0FBR25DLGtCQUFBO0FBQUEsWUFDTix3Q0FDRSxVQUFVLENBQ1osSUFBSSxXQUFXO0FBQUEsVUFDakI7QUFHQSxnQkFBTSxXQUFXLE1BQU0sTUFBTSxHQUFHLE9BQU8sT0FBTyxpQkFBaUI7QUFBQSxZQUM3RCxRQUFRO0FBQUEsWUFDUixTQUFTO0FBQUEsY0FDUCxnQkFBZ0I7QUFBQSxjQUNoQixlQUFlLFVBQVUsVUFBVSxLQUFLO0FBQUEsY0FDeEMsaUJBQWlCO0FBQUEsWUFDbkI7QUFBQSxZQUNBLGFBQWE7QUFBQSxZQUNiLE9BQU87QUFBQSxZQUNQLE1BQU07QUFBQSxZQUNOLE1BQU0sS0FBSyxVQUFVO0FBQUEsY0FDbkIsR0FBRztBQUFBLGNBQ0gsU0FBU3FCLE9BQVUsU0FBUyxZQUFZLE9BQU87QUFBQSxZQUNoRCxDQUFBO0FBQUEsVUFBQSxDQUNGO0FBRUcsY0FBQSxDQUFDLFNBQVMsSUFBSTtBQUNoQixrQkFBTSxJQUFJLE1BQU0sNkJBQTZCLFNBQVMsVUFBVSxFQUFFO0FBQUEsVUFBQTtBQUc5RCxnQkFBQSxpQkFBaUIsTUFBTSxTQUFTLEtBQUs7QUFDckMsZ0JBQUEsbUJBQW1CLHlCQUF5QixjQUFjO0FBRzFELGdCQUFBLEVBQUUsV0FBVyxDQUFBLE1BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFDN0QsZ0JBQUEsT0FBTyxRQUFRLE1BQU0sSUFBSTtBQUFBLFlBQzdCLFVBQVUsQ0FBQyxHQUFHLFVBQVUsZ0JBQWdCO0FBQUEsVUFBQSxDQUN6QztBQUVNLGlCQUFBO0FBQUEsaUJBQ0EsT0FBTztBQUNOLGtCQUFBO0FBQUEsWUFDTiw4Q0FDRSxVQUFVLENBQ1osSUFBSSxXQUFXO0FBQUEsWUFDZjtBQUFBLFVBQ0Y7QUFFSSxjQUFBLFVBQVUsY0FBYyxHQUFHO0FBQzdCLGtCQUFNLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLFdBQVcsQ0FBQztBQUMvRDtBQUFBLFVBQUEsT0FDSztBQUNDLGtCQUFBO0FBQUEsVUFBQTtBQUFBLFFBQ1I7QUFBQSxNQUNGO0FBSUksWUFBQSxJQUFJLE1BQU0sZ0RBQWdEO0FBQUEsSUFDbEU7QUFBQTtBQUFBLElBR0EsTUFBTSxjQUFjLFNBQW9DO0FBQ3RELFlBQU0sY0FBYztBQUNwQixZQUFNLGNBQWM7QUFDcEIsVUFBSSxVQUFVO0FBRWQsYUFBTyxVQUFVLGFBQWE7QUFDeEIsWUFBQTtBQUNJLGdCQUFBLFlBQVksTUFBTSxhQUFhO0FBQ2pDLGNBQUEsQ0FBQyxVQUFVLE9BQU87QUFDZCxrQkFBQSxJQUFJLE1BQU0seUJBQXlCO0FBQUEsVUFBQTtBQUduQyxrQkFBQTtBQUFBLFlBQ04sd0NBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFVBQ2pCO0FBR0EsZ0JBQU0sZUFBZTtBQUFBLFlBQ25CLEtBQUssUUFBUTtBQUFBLFlBQ2IsU0FBUyxRQUFRO0FBQUEsWUFDakIsT0FBTyxRQUFRO0FBQUE7QUFBQSxZQUNmLFNBQVNBLE9BQVUsU0FBUyxRQUFRLE9BQU87QUFBQSxZQUMzQyxVQUFVLFFBQVE7QUFBQSxZQUNsQixNQUFNLFFBQVE7QUFBQSxZQUNkLFlBQVksUUFBUTtBQUFBLFVBQ3RCO0FBR0EsZ0JBQU0sV0FBVyxNQUFNLE1BQU0sR0FBRyxPQUFPLE9BQU8saUJBQWlCO0FBQUEsWUFDN0QsUUFBUTtBQUFBLFlBQ1IsU0FBUztBQUFBLGNBQ1AsZ0JBQWdCO0FBQUEsY0FDaEIsUUFBUTtBQUFBLGNBQ1IsZUFBZSxVQUFVLFVBQVUsS0FBSztBQUFBLGNBQ3hDLGlCQUFpQjtBQUFBLFlBQ25CO0FBQUEsWUFDQSxhQUFhO0FBQUEsWUFDYixPQUFPO0FBQUEsWUFDUCxNQUFNO0FBQUEsWUFDTixNQUFNLEtBQUssVUFBVSxZQUFZO0FBQUEsVUFBQSxDQUNsQztBQUVHLGNBQUEsQ0FBQyxTQUFTLElBQUk7QUFDaEIsa0JBQU0sSUFBSSxNQUFNLDZCQUE2QixTQUFTLFVBQVUsRUFBRTtBQUFBLFVBQUE7QUFHOUQsZ0JBQUEsaUJBQWlCLE1BQU0sU0FBUyxLQUFLO0FBRzNDLGdCQUFNLG1CQUFtQjtBQUFBLFlBQ3ZCLEdBQUcseUJBQXlCLGNBQWM7QUFBQSxZQUMxQyxPQUFPLGVBQWUsU0FBUyxlQUFlO0FBQUE7QUFBQSxVQUNoRDtBQUdNLGdCQUFBLEVBQUUsV0FBVyxDQUFBLE1BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFHbkUsZ0JBQU0sa0JBQWtCLFNBQVMsSUFBSSxDQUFDLE1BQWU7QUFDL0MsZ0JBQUEsRUFBRSxPQUFPLGlCQUFpQixJQUFJO0FBQ3pCLHFCQUFBLEVBQUUsR0FBRyxpQkFBaUI7QUFBQSxZQUFBO0FBRXhCLG1CQUFBLEVBQUUsR0FBRyxFQUFFO0FBQUEsVUFBQSxDQUNmO0FBRUQsZ0JBQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxFQUFFLFVBQVUsaUJBQWlCO0FBRXJELGlCQUFBO0FBQUEsaUJBQ0EsT0FBTztBQUNOLGtCQUFBO0FBQUEsWUFDTiw4Q0FDRSxVQUFVLENBQ1osSUFBSSxXQUFXO0FBQUEsWUFDZjtBQUFBLFVBQ0Y7QUFFSSxjQUFBLFVBQVUsY0FBYyxHQUFHO0FBQzdCLGtCQUFNLElBQUksUUFBUSxDQUFDLFlBQVksV0FBVyxTQUFTLFdBQVcsQ0FBQztBQUMvRDtBQUFBLFVBQUEsT0FDSztBQUNDLGtCQUFBO0FBQUEsVUFBQTtBQUFBLFFBQ1I7QUFBQSxNQUNGO0FBSUksWUFBQSxJQUFJLE1BQU0sZ0RBQWdEO0FBQUEsSUFDbEU7QUFBQTtBQUFBLElBR0EsTUFBTSxjQUFjLElBQTJCO0FBQzdDLFlBQU0sY0FBYztBQUNwQixZQUFNLGNBQWM7QUFDcEIsVUFBSSxVQUFVO0FBRWQsYUFBTyxVQUFVLGFBQWE7QUFDeEIsWUFBQTtBQUNJLGdCQUFBLFlBQVksTUFBTSxhQUFhO0FBQ2pDLGNBQUEsQ0FBQyxVQUFVLE9BQU87QUFDcEIsb0JBQVEsTUFBTSxpREFBaUQ7QUFDekQsa0JBQUEsSUFBSSxNQUFNLHlCQUF5QjtBQUFBLFVBQUE7QUFHbkMsa0JBQUE7QUFBQSxZQUNOLHdDQUNFLFVBQVUsQ0FDWixJQUFJLFdBQVcsTUFBTSxFQUFFO0FBQUEsVUFDekI7QUFHTSxnQkFBQSxZQUFZLEdBQUcsT0FBTyxPQUFPO0FBQzNCLGtCQUFBLElBQUksMEJBQTBCLFNBQVMsRUFBRTtBQUczQyxnQkFBQSxXQUFXLE1BQU0sTUFBTSxXQUFXO0FBQUEsWUFDdEMsUUFBUTtBQUFBLFlBQ1IsU0FBUztBQUFBLGNBQ1AsZ0JBQWdCO0FBQUEsY0FDaEIsUUFBUTtBQUFBLGNBQ1IsZUFBZSxVQUFVLFVBQVUsS0FBSztBQUFBLGNBQ3hDLGlCQUFpQjtBQUFBLFlBQ25CO0FBQUEsWUFDQSxhQUFhO0FBQUEsWUFDYixPQUFPO0FBQUEsWUFDUCxNQUFNO0FBQUEsWUFDTixNQUFNLEtBQUssVUFBVSxFQUFFLEdBQVEsQ0FBQTtBQUFBO0FBQUEsVUFBQSxDQUNoQztBQUVELGtCQUFRLElBQUksc0NBQXNDLFNBQVMsTUFBTSxFQUFFO0FBRS9ELGNBQUEsQ0FBQyxTQUFTLElBQUk7QUFDVixrQkFBQSxZQUFZLE1BQU0sU0FBUyxLQUFLO0FBQzlCLG9CQUFBLE1BQU0scUNBQXFDLFNBQVMsRUFBRTtBQUM5RCxrQkFBTSxJQUFJO0FBQUEsY0FDUiw2QkFBNkIsU0FBUyxVQUFVLE1BQU0sU0FBUztBQUFBLFlBQ2pFO0FBQUEsVUFBQTtBQUlJLGdCQUFBLEVBQUUsV0FBVyxDQUFBLE1BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFDM0Qsa0JBQUE7QUFBQSxZQUNOLDZEQUE2RCxTQUFTLE1BQU07QUFBQSxVQUM5RTtBQUVBLGdCQUFNLGtCQUFrQixTQUFTO0FBQUEsWUFDL0IsQ0FBQyxZQUFxQixRQUFRLE9BQU87QUFBQSxVQUN2QztBQUVRLGtCQUFBO0FBQUEsWUFDTiwrQkFBK0IsZ0JBQWdCLE1BQU07QUFBQSxVQUN2RDtBQUNBLGdCQUFNLE9BQU8sUUFBUSxNQUFNLElBQUksRUFBRSxVQUFVLGlCQUFpQjtBQUM1RCxrQkFBUSxJQUFJLGlEQUFpRDtBQUU3RDtBQUFBLGlCQUNPLE9BQU87QUFDTixrQkFBQTtBQUFBLFlBQ04sOENBQ0UsVUFBVSxDQUNaLElBQUksV0FBVztBQUFBLFlBQ2Y7QUFBQSxVQUNGO0FBRUksY0FBQSxVQUFVLGNBQWMsR0FBRztBQUM3QixrQkFBTSxJQUFJLFFBQVEsQ0FBQyxZQUFZLFdBQVcsU0FBUyxXQUFXLENBQUM7QUFDL0Q7QUFBQSxVQUFBLE9BQ0s7QUFDQyxrQkFBQTtBQUFBLFVBQUE7QUFBQSxRQUNSO0FBQUEsTUFDRjtBQUlJLFlBQUEsSUFBSSxNQUFNLGdEQUFnRDtBQUFBLElBQ2xFO0FBQUE7QUFBQSxJQUdBLE1BQU0sZUFBbUM7QUFDbkMsVUFBQTtBQUVJLGNBQUEsa0JBQWtCLE1BQU0sS0FBSyxjQUFjO0FBRzNDLGNBQUEsRUFBRSxVQUFVLGdCQUFnQixPQUFPLE1BQU0sT0FBTyxRQUFRLE1BQU07QUFBQSxVQUNsRTtBQUFBLFFBQ0Y7QUFHQSxjQUFNLE9BQU8sUUFBUSxNQUFNLElBQUksRUFBRSxVQUFVLGlCQUFpQjtBQUVyRCxlQUFBO0FBQUEsZUFDQSxPQUFPO0FBQ04sZ0JBQUEsTUFBTSxzQ0FBc0MsS0FBSztBQUN6RCxlQUFPLENBQUM7QUFBQSxNQUFBO0FBQUEsSUFFWjtBQUFBO0FBQUEsSUFHQSxNQUFNLGNBQWtDO0FBQ2xDLFVBQUE7QUFDSSxjQUFBLEVBQUUsV0FBVyxDQUFBLE1BQU8sTUFBTSxPQUFPLFFBQVEsTUFBTSxJQUFJLFVBQVU7QUFDNUQsZUFBQTtBQUFBLGVBQ0EsT0FBTztBQUNOLGdCQUFBLE1BQU0sc0NBQXNDLEtBQUs7QUFDekQsZUFBTyxDQUFDO0FBQUEsTUFBQTtBQUFBLElBRVo7QUFBQTtBQUFBLElBR0EsTUFBTSxnQkFBK0I7QUFDL0IsVUFBQTtBQUVJLGNBQUEsa0JBQWtCLE1BQU0sS0FBSyxjQUFjO0FBRzNDLGNBQUEsRUFBRSxVQUFVLG9CQUFvQixHQUNwQyxJQUFBLE1BQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxVQUFVO0FBRzNDLGNBQU0sT0FBTyxRQUFRLE1BQU0sSUFBSSxFQUFFLFVBQVUsaUJBQWlCO0FBQUEsZUFDckQsT0FBTztBQUNOLGdCQUFBLE1BQU0sc0NBQXNDLEtBQUs7QUFBQSxNQUFBO0FBQUEsSUFDM0Q7QUFBQSxFQUVKOzs7O0FDdGJBLFFBQUEsYUFBQSxpQkFBQSxNQUFBO0FBSUUsWUFBQSxJQUFBLDBDQUFBO0FBQ0EsWUFBQSxJQUFBLDBCQUFBLE9BQUEsS0FBQTtBQUdBLFVBQUEsd0JBQUEsT0FBQSxxQkFBQSxVQUFBO0FBR0UsWUFBQSxjQUFBO0FBQ0EsWUFBQSxhQUFBO0FBQ0EsVUFBQSxVQUFBO0FBRUEsYUFBQSxVQUFBLGFBQUE7QUFDRSxZQUFBO0FBQ0Usa0JBQUE7QUFBQSxZQUFRLHNDQUFBLFVBQUEsQ0FBQSxJQUFBLFdBQUE7QUFBQSxVQUMwRDtBQUVsRSxnQkFBQSxrQkFBQSxNQUFBLHNCQUFBLGtCQUFBO0FBQ0EsaUJBQUE7QUFBQSxRQUFPLFNBQUEsT0FBQTtBQUVQO0FBQ0EsZ0JBQUEsUUFBQSxhQUFBLEtBQUEsSUFBQSxHQUFBLFVBQUEsQ0FBQTtBQUNBLGtCQUFBO0FBQUEsWUFBUSxxQ0FBQSxPQUFBO0FBQUEsWUFDc0M7QUFBQSxVQUM1QztBQUdGLGNBQUEsV0FBQSxhQUFBO0FBQ0Usb0JBQUEsTUFBQSwrQ0FBQTtBQUNBLG1CQUFBO0FBQUEsVUFBTztBQUdULGtCQUFBLElBQUEsMEJBQUEsS0FBQSxPQUFBO0FBQ0EsZ0JBQUEsSUFBQSxRQUFBLENBQUEsWUFBQSxXQUFBLFNBQUEsS0FBQSxDQUFBO0FBQUEsUUFBeUQ7QUFBQSxNQUMzRDtBQUdGLGFBQUE7QUFBQSxJQUFPO0FBSVQsMEJBQUEsS0FBQSxFQUFBLEtBQUEsT0FBQSxvQkFBQTtBQUVJLFVBQUEsaUJBQUE7QUFFRSxZQUFBO0FBQ0UsZ0JBQUEsZUFBQSxhQUFBO0FBQUEsUUFBa0MsU0FBQSxPQUFBO0FBRWxDLGtCQUFBLE1BQUEsbUNBQUEsS0FBQTtBQUFBLFFBQXNEO0FBQUEsTUFDeEQsT0FBQTtBQUdBLGdCQUFBO0FBQUEsVUFBUTtBQUFBLFFBQ047QUFBQSxNQUNGO0FBQUEsSUFDRixDQUFBLEVBQUEsTUFBQSxDQUFBLFVBQUE7QUFHQSxjQUFBLE1BQUEscURBQUEsS0FBQTtBQUFBLElBQXdFLENBQUE7QUFJNUUsZ0JBQUEsWUFBQTtBQUNFLFlBQUEsWUFBQSxNQUFBLGFBQUE7QUFDQSxVQUFBLFVBQUEsaUJBQUE7QUFDRSxZQUFBO0FBQ0UsZ0JBQUEsZUFBQSxhQUFBO0FBQUEsUUFBa0MsU0FBQSxPQUFBO0FBRWxDLGtCQUFBLE1BQUEsb0NBQUEsS0FBQTtBQUFBLFFBQXVEO0FBQUEsTUFDekQ7QUFBQSxJQUNGLEdBQUEsSUFBQSxLQUFBLEdBQUE7QUFJRixZQUFBLFFBQUEsVUFBQSxZQUFBLENBQUEsU0FBQSxjQUFBO0FBQ0UsVUFBQSxjQUFBLFdBQUEsUUFBQSxPQUFBO0FBQ0UsZ0JBQUEsSUFBQSxvREFBQTtBQUNBLHFCQUFBLEVBQUEsS0FBQSxPQUFBLGNBQUE7QUFDRSxjQUFBLFVBQUEsaUJBQUE7QUFDRSxnQkFBQTtBQUNFLG9CQUFBLGVBQUEsYUFBQTtBQUFBLFlBQWtDLFNBQUEsT0FBQTtBQUVsQyxzQkFBQSxNQUFBLDhDQUFBLEtBQUE7QUFBQSxZQUFpRTtBQUFBLFVBQ25FO0FBQUEsUUFDRixDQUFBO0FBQUEsTUFDRDtBQUFBLElBQ0gsQ0FBQTtBQUlGLFVBQUEsbUJBQUE7QUFBQSxNQUF5QjtBQUFBLFFBQ3ZCLElBQUEsT0FBQSxXQUFBO0FBQUEsUUFDd0IsU0FBQTtBQUFBLFFBQ2IsT0FBQTtBQUFBLFFBQ0YsU0FBQTtBQUFBLFFBQ0UsVUFBQTtBQUFBLFFBQ0MsTUFBQTtBQUFBLFFBQ0osWUFBQTtBQUFBLE1BQ007QUFBQSxJQUNkO0FBSUYsWUFBQSxRQUFBLFlBQUEsWUFBQSxPQUFBLFlBQUE7QUFDRSxjQUFBLElBQUEsMkNBQUEsUUFBQSxNQUFBO0FBRUEsVUFBQTtBQUNFLFlBQUEsUUFBQSxXQUFBLFdBQUE7QUFDRSxrQkFBQSxJQUFBLDhDQUFBO0FBQ0EsZ0JBQUEsUUFBQSxRQUFBLE1BQUEsSUFBQSxFQUFBLFVBQUEsa0JBQUE7QUFDQSxrQkFBQSxJQUFBLDZDQUFBO0FBR0EsZ0JBQUEsa0JBQUEsTUFBQSxzQkFBQSxJQUFBO0FBR0EsY0FBQSxpQkFBQTtBQUNFLGdCQUFBO0FBQ0UseUJBQUEsV0FBQSxrQkFBQTtBQUNFLHNCQUFBLGVBQUEsY0FBQSxPQUFBO0FBQUEsY0FBMEM7QUFFNUMsc0JBQUEsSUFBQSwrQ0FBQTtBQUFBLFlBQTJELFNBQUEsT0FBQTtBQUUzRCxzQkFBQSxNQUFBLDhDQUFBLEtBQUE7QUFBQSxZQUFpRTtBQUFBLFVBQ25FO0FBQUEsUUFDRixPQUFBO0FBR0EsZ0JBQUEsc0JBQUEsS0FBQTtBQUFBLFFBQWlDO0FBQUEsTUFDbkMsU0FBQSxPQUFBO0FBRUEsZ0JBQUEsTUFBQSxzQ0FBQSxLQUFBO0FBQUEsTUFBeUQ7QUFHM0QsVUFBQTtBQUVFLGdCQUFBLFFBQUEsTUFBQSxJQUFBLENBQUEsVUFBQSxHQUFBLENBQUFDLFlBQUE7QUFDRSxjQUFBLENBQUFBLFFBQUEsWUFBQUEsUUFBQSxTQUFBLFdBQUEsR0FBQTtBQUNFLG9CQUFBLElBQUEsNkNBQUE7QUFDQSxvQkFBQSxRQUFBLE1BQUEsSUFBQSxFQUFBLFVBQUEsa0JBQUE7QUFBQSxVQUF3RDtBQUFBLFFBQzFELENBQUE7QUFBQSxNQUNELFNBQUEsT0FBQTtBQUVELGdCQUFBLE1BQUEsbURBQUEsS0FBQTtBQUFBLE1BQXNFO0FBQUEsSUFDeEUsQ0FBQTtBQUlGLFVBQUEsa0JBQUEsb0JBQUEsSUFBQTtBQUdBLFlBQUEsUUFBQSxVQUFBLFlBQUEsQ0FBQSxTQUFBLFFBQUEsaUJBQUE7O0FBQ0U7QUFDRSxnQkFBQSxJQUFBLHNDQUFBO0FBQUEsVUFBa0Q7QUFBQSxVQUNoRDtBQUFBLFVBQ0EsTUFBQUMsTUFBQSxPQUFBLFFBQUEsZ0JBQUFBLElBQUE7QUFBQSxVQUNpQixNQUFBQyxNQUFBLE9BQUEsUUFBQSxnQkFBQUEsSUFBQTtBQUFBLFFBQ0EsQ0FBQTtBQUFBLE1BQ2xCO0FBR0gsVUFBQSxRQUFBLFNBQUEscUJBQUE7QUFDRSx3QkFBQSxFQUFBLEtBQUEsQ0FBQSxvQkFBQTtBQUNFLHVCQUFBLEVBQUEsaUJBQUE7QUFBQSxRQUFnQyxDQUFBO0FBRWxDLGVBQUE7QUFBQSxNQUFPO0FBR1QsVUFBQSxRQUFBLFNBQUEsZ0JBQUE7QUFDRSxnQkFBQSxJQUFBLDBDQUFBO0FBQ0EsZ0JBQUEsUUFBQSxNQUFBLElBQUEsQ0FBQSxVQUFBLEdBQUEsQ0FBQUYsWUFBQTtBQUNFLGNBQUEsUUFBQSxRQUFBLFdBQUE7QUFDRSxvQkFBQTtBQUFBLGNBQVE7QUFBQSxjQUNOLFFBQUEsUUFBQTtBQUFBLFlBQ2dCO0FBRWxCLHlCQUFBLEVBQUEsT0FBQSxRQUFBLFFBQUEsVUFBQSxDQUFBO0FBQ0E7QUFBQSxVQUFBO0FBSUYsY0FBQSxXQUFBLE1BQUEsUUFBQUEsUUFBQSxRQUFBLElBQUFBLFFBQUEsV0FBQSxDQUFBO0FBR0Esa0JBQUEsSUFBQSx5Q0FBQUEsUUFBQSxRQUFBO0FBQ0Esa0JBQUEsSUFBQSx3Q0FBQSxRQUFBO0FBR0EsY0FBQSxTQUFBLFdBQUEsR0FBQTtBQUNFLHVCQUFBO0FBRUEsb0JBQUEsUUFBQSxNQUFBLElBQUEsRUFBQSxVQUFBLGtCQUFBO0FBQ0Esb0JBQUE7QUFBQSxjQUFRO0FBQUEsY0FDTjtBQUFBLFlBQ0E7QUFBQSxVQUNGO0FBR0Ysa0JBQUEsSUFBQSxrREFBQSxRQUFBO0FBQ0EsdUJBQUEsRUFBQSxVQUFBO0FBQUEsUUFBbUMsQ0FBQTtBQUVyQyxlQUFBO0FBQUEsTUFBTztBQUdULFVBQUEsUUFBQSxTQUFBLG9CQUFBO0FBQ0UsU0FBQSxZQUFBOztBQUNFLGtCQUFBLElBQUEsNENBQUE7QUFDQSxjQUFBLEdBQUFDLE1BQUEsUUFBQSxVQUFBLGdCQUFBQSxJQUFBLFNBQUE7QUFDRSxvQkFBQSxNQUFBLDhCQUFBO0FBQ0EseUJBQUEsRUFBQSxTQUFBLE9BQUEsT0FBQSxvQkFBQSxDQUFBO0FBQ0E7QUFBQSxVQUFBO0FBR0YsY0FBQTtBQUNFLGtCQUFBLFVBQUEsTUFBQSxZQUFBLFFBQUEsS0FBQTtBQUNBLGdCQUFBLFNBQUE7QUFDRSxzQkFBQSxJQUFBLHdDQUFBO0FBRUEsa0JBQUE7QUFDRSxzQkFBQSxlQUFBLGFBQUE7QUFDQSw2QkFBQSxFQUFBLFNBQUEsTUFBQTtBQUFBLGNBQThCLFNBQUEsT0FBQTtBQUU5Qix3QkFBQTtBQUFBLGtCQUFRO0FBQUEsa0JBQ047QUFBQSxnQkFDQTtBQUVGLDZCQUFBLEVBQUEsU0FBQSxNQUFBO0FBQUEsY0FBOEI7QUFBQSxZQUNoQyxPQUFBO0FBRUEsc0JBQUEsTUFBQSxzQ0FBQTtBQUNBLG9CQUFBLFFBQUEsUUFBQSxNQUFBLE9BQUE7QUFBQSxnQkFBbUM7QUFBQSxnQkFDakM7QUFBQSxnQkFDQTtBQUFBLGdCQUNBO0FBQUEsZ0JBQ0E7QUFBQSxjQUNBLENBQUE7QUFFRiwyQkFBQSxFQUFBLFNBQUEsT0FBQSxPQUFBLGdCQUFBLENBQUE7QUFBQSxZQUF1RDtBQUFBLFVBQ3pELFNBQUEsT0FBQTtBQUVBLG9CQUFBLE1BQUEsd0NBQUEsS0FBQTtBQUNBLHlCQUFBLEVBQUEsU0FBQSxPQUFBLE9BQUEsMkJBQUEsQ0FBQTtBQUFBLFVBQWtFO0FBQUEsUUFDcEUsR0FBQTtBQUVGLGVBQUE7QUFBQSxNQUFPO0FBR1QsVUFBQSxRQUFBLFNBQUEsZUFBQTtBQUNFLHdCQUFBLEVBQUEsS0FBQSxDQUFBLG9CQUFBO0FBRUksdUJBQUEsRUFBQSxpQkFBQTtBQUFBLFFBQWdDLENBQUEsRUFBQSxNQUFBLENBQUEsVUFBQTtBQUdoQyxrQkFBQSxNQUFBLG9DQUFBLEtBQUE7QUFDQSx1QkFBQSxFQUFBLGlCQUFBLE9BQUE7QUFBQSxRQUF1QyxDQUFBO0FBRTNDLGVBQUE7QUFBQSxNQUFPO0FBR1QsVUFBQSxRQUFBLFNBQUEsdUJBQUE7QUFDRSxjQUFBLFNBQUEsWUFBQSxRQUFBLG1CQUFBO0FBQ0EsWUFBQSxTQUFBLENBQUEsZ0JBQUEsSUFBQSxLQUFBLEdBQUE7QUFDRSwwQkFBQSxJQUFBLEtBQUE7QUFDQSxrQkFBQSxJQUFBLGtCQUFBLEtBQUEsaUNBQUE7QUFDQSx1QkFBQSxFQUFBLFNBQUEsTUFBQTtBQUFBLFFBQThCLFdBQUEsT0FBQTtBQUU5QixrQkFBQSxJQUFBLGtCQUFBLEtBQUEsc0JBQUE7QUFDQSx1QkFBQSxFQUFBLFNBQUEsTUFBQSxvQkFBQSxLQUFBLENBQUE7QUFBQSxRQUF3RDtBQUUxRCxlQUFBO0FBQUEsTUFBTztBQUdULFVBQUEsUUFBQSxTQUFBLGdCQUFBO0FBRUUsZ0JBQUEsUUFBQSxZQUFBLEVBQUEsTUFBQSxvQkFBQSxDQUFBO0FBQ0EsZUFBQTtBQUFBLE1BQU87QUFBQSxJQUNULENBQUE7QUFJRixZQUFBLEtBQUEsVUFBQSxZQUFBLENBQUEsVUFBQTtBQUNFLHNCQUFBLE9BQUEsS0FBQTtBQUNBLGNBQUEsSUFBQSw2QkFBQSxLQUFBLEVBQUE7QUFBQSxJQUFnRCxDQUFBO0FBQUEsRUFFcEQsQ0FBQTs7OztBQ3pTQSxNQUFJLGdCQUFnQixNQUFNO0FBQUEsSUFDeEIsWUFBWSxjQUFjO0FBQ3hCLFVBQUksaUJBQWlCLGNBQWM7QUFDakMsYUFBSyxZQUFZO0FBQ2pCLGFBQUssa0JBQWtCLENBQUMsR0FBRyxjQUFjLFNBQVM7QUFDbEQsYUFBSyxnQkFBZ0I7QUFDckIsYUFBSyxnQkFBZ0I7QUFBQSxNQUMzQixPQUFXO0FBQ0wsY0FBTSxTQUFTLHVCQUF1QixLQUFLLFlBQVk7QUFDdkQsWUFBSSxVQUFVO0FBQ1osZ0JBQU0sSUFBSSxvQkFBb0IsY0FBYyxrQkFBa0I7QUFDaEUsY0FBTSxDQUFDLEdBQUcsVUFBVSxVQUFVLFFBQVEsSUFBSTtBQUMxQyx5QkFBaUIsY0FBYyxRQUFRO0FBQ3ZDLHlCQUFpQixjQUFjLFFBQVE7QUFFdkMsYUFBSyxrQkFBa0IsYUFBYSxNQUFNLENBQUMsUUFBUSxPQUFPLElBQUksQ0FBQyxRQUFRO0FBQ3ZFLGFBQUssZ0JBQWdCO0FBQ3JCLGFBQUssZ0JBQWdCO0FBQUEsTUFDM0I7QUFBQSxJQUNBO0FBQUEsSUFDRSxTQUFTLEtBQUs7QUFDWixVQUFJLEtBQUs7QUFDUCxlQUFPO0FBQ1QsWUFBTSxJQUFJLE9BQU8sUUFBUSxXQUFXLElBQUksSUFBSSxHQUFHLElBQUksZUFBZSxXQUFXLElBQUksSUFBSSxJQUFJLElBQUksSUFBSTtBQUNqRyxhQUFPLENBQUMsQ0FBQyxLQUFLLGdCQUFnQixLQUFLLENBQUMsYUFBYTtBQUMvQyxZQUFJLGFBQWE7QUFDZixpQkFBTyxLQUFLLFlBQVksQ0FBQztBQUMzQixZQUFJLGFBQWE7QUFDZixpQkFBTyxLQUFLLGFBQWEsQ0FBQztBQUM1QixZQUFJLGFBQWE7QUFDZixpQkFBTyxLQUFLLFlBQVksQ0FBQztBQUMzQixZQUFJLGFBQWE7QUFDZixpQkFBTyxLQUFLLFdBQVcsQ0FBQztBQUMxQixZQUFJLGFBQWE7QUFDZixpQkFBTyxLQUFLLFdBQVcsQ0FBQztBQUFBLE1BQ2hDLENBQUs7QUFBQSxJQUNMO0FBQUEsSUFDRSxZQUFZLEtBQUs7QUFDZixhQUFPLElBQUksYUFBYSxXQUFXLEtBQUssZ0JBQWdCLEdBQUc7QUFBQSxJQUMvRDtBQUFBLElBQ0UsYUFBYSxLQUFLO0FBQ2hCLGFBQU8sSUFBSSxhQUFhLFlBQVksS0FBSyxnQkFBZ0IsR0FBRztBQUFBLElBQ2hFO0FBQUEsSUFDRSxnQkFBZ0IsS0FBSztBQUNuQixVQUFJLENBQUMsS0FBSyxpQkFBaUIsQ0FBQyxLQUFLO0FBQy9CLGVBQU87QUFDVCxZQUFNLHNCQUFzQjtBQUFBLFFBQzFCLEtBQUssc0JBQXNCLEtBQUssYUFBYTtBQUFBLFFBQzdDLEtBQUssc0JBQXNCLEtBQUssY0FBYyxRQUFRLFNBQVMsRUFBRSxDQUFDO0FBQUEsTUFDbkU7QUFDRCxZQUFNLHFCQUFxQixLQUFLLHNCQUFzQixLQUFLLGFBQWE7QUFDeEUsYUFBTyxDQUFDLENBQUMsb0JBQW9CLEtBQUssQ0FBQyxVQUFVLE1BQU0sS0FBSyxJQUFJLFFBQVEsQ0FBQyxLQUFLLG1CQUFtQixLQUFLLElBQUksUUFBUTtBQUFBLElBQ2xIO0FBQUEsSUFDRSxZQUFZLEtBQUs7QUFDZixZQUFNLE1BQU0scUVBQXFFO0FBQUEsSUFDckY7QUFBQSxJQUNFLFdBQVcsS0FBSztBQUNkLFlBQU0sTUFBTSxvRUFBb0U7QUFBQSxJQUNwRjtBQUFBLElBQ0UsV0FBVyxLQUFLO0FBQ2QsWUFBTSxNQUFNLG9FQUFvRTtBQUFBLElBQ3BGO0FBQUEsSUFDRSxzQkFBc0IsU0FBUztBQUM3QixZQUFNLFVBQVUsS0FBSyxlQUFlLE9BQU87QUFDM0MsWUFBTSxnQkFBZ0IsUUFBUSxRQUFRLFNBQVMsSUFBSTtBQUNuRCxhQUFPLE9BQU8sSUFBSSxhQUFhLEdBQUc7QUFBQSxJQUN0QztBQUFBLElBQ0UsZUFBZSxRQUFRO0FBQ3JCLGFBQU8sT0FBTyxRQUFRLHVCQUF1QixNQUFNO0FBQUEsSUFDdkQ7QUFBQSxFQUNBO0FBQ0EsTUFBSSxlQUFlO0FBQ25CLGVBQWEsWUFBWSxDQUFDLFFBQVEsU0FBUyxRQUFRLE9BQU8sS0FBSztBQUMvRCxNQUFJLHNCQUFzQixjQUFjLE1BQU07QUFBQSxJQUM1QyxZQUFZLGNBQWMsUUFBUTtBQUNoQyxZQUFNLDBCQUEwQixZQUFZLE1BQU0sTUFBTSxFQUFFO0FBQUEsSUFDOUQ7QUFBQSxFQUNBO0FBQ0EsV0FBUyxpQkFBaUIsY0FBYyxVQUFVO0FBQ2hELFFBQUksQ0FBQyxhQUFhLFVBQVUsU0FBUyxRQUFRLEtBQUssYUFBYTtBQUM3RCxZQUFNLElBQUk7QUFBQSxRQUNSO0FBQUEsUUFDQSxHQUFHLFFBQVEsMEJBQTBCLGFBQWEsVUFBVSxLQUFLLElBQUksQ0FBQztBQUFBLE1BQ3ZFO0FBQUEsRUFDTDtBQUNBLFdBQVMsaUJBQWlCLGNBQWMsVUFBVTtBQUNoRCxRQUFJLFNBQVMsU0FBUyxHQUFHO0FBQ3ZCLFlBQU0sSUFBSSxvQkFBb0IsY0FBYyxnQ0FBZ0M7QUFDOUUsUUFBSSxTQUFTLFNBQVMsR0FBRyxLQUFLLFNBQVMsU0FBUyxLQUFLLENBQUMsU0FBUyxXQUFXLElBQUk7QUFDNUUsWUFBTSxJQUFJO0FBQUEsUUFDUjtBQUFBLFFBQ0E7QUFBQSxNQUNEO0FBQUEsRUFDTDs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OzsiLCJ4X2dvb2dsZV9pZ25vcmVMaXN0IjpbMCwxLDIsNSw4XX0=
