/* PhosVista: one scroll story, one camera, drawn here in WebGL2 with no library and no outside file.
   Four small worlds, each made when it is about to be needed:
     map      1 the world, 2 laid flat, 3 taken apart, 9 the whole map
     city     4 coming down through the haze, 5 the datacenter
     room     6 the aisle, 7 the desk
     implant  8 what the light finds
   They join without a cut: a cloud between map and city, a window between city and aisle (the room really stands
   behind the glass), the screen between desk and implant (the implant really lies behind it), a cloud back to the map.
   Words on the workstation and the implant's list are plain 2D text on canvases of their own, so they stay sharp.
   This same file also runs once more as a Worker: there it only works out shapes (the city, the people) and hands them
   over, so no frame has to wait for them. Where no Worker is allowed, the page makes them itself while nothing moves. */
(function () {
  'use strict';
  var WK = typeof document === 'undefined', SELF = !WK && document.currentScript, gl, small = false;
  if (!WK) {
  var root = document.documentElement;
  var calm = !window.matchMedia('screen and (prefers-reduced-motion: no-preference)').matches;
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !calm) {
    var rio = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }); }, { threshold: 0.12 });
    reveals.forEach(function (el) { rio.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  var sec = document.getElementById('story'), cv = document.getElementById('story-canvas'), uc = document.getElementById('story-text'),
    stage = sec.querySelector('.stage'), btn = document.querySelector('.motion'), hero = sec.querySelector('.story-hero');
  var steps = [].slice.call(sec.querySelectorAll('.step')), ticks = [].slice.call(sec.querySelectorAll('.rail a')), nexts = steps.map(function (s) { return s.querySelector('.next'); });
  gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  /* no WebGL2: the page becomes the calm chapter list it also is without script, over a still picture */
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) { root.classList.remove('js'); return; }
  var ui = uc.getContext('2d');
  small = Math.min(screen.width, screen.height) < 700;
  }
  var par, tim, tq = null;
  var P = {}, G = {}, T = {}, W = 0, H = 0, rw, rh, tall = false, cam;
  var zo = false, CT = 0, AT = [0, 0, 1, 1]; /* a small screen, where the camera goes close to the monitor; and the part of the page free of words: left, top, right, bottom */

  /* where things happen along the scroll, 0 to 1. Chapters: the same places as before */
  var S = { hero: 0.034, flat: 0.092, apart: 0.184, dive: 0.258, city: 0.298, dc: 0.346, near: 0.396, open: 0.452, aisle: 0.488, door: 0.585, desk: 0.632, into: 0.776, implant: 0.806, rise: 0.925, back: 0.946 };
  var CH = [0.037, S.flat, S.apart, S.dive, S.dc, 0.466, 0.6, 0.79, 0.942]; /* the first p of each chapter */
  var REST = [0.07, 0.15, 0.236, 0.318, 0.386, 0.525, 0.75, 0.9, 0.99]; /* where a chapter link lands */

  var HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
  var FSV = HEAD + `out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,.99999,1.);}`;
  /* what the worlds other than the city share */
  var BASE = `
uniform mat4 uVP,uSM;uniform vec3 uCam;uniform float uT;uniform int uQ;uniform vec2 uRes;uniform sampler2D uN,uRef;uniform sampler2DShadow uSh;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec4 nz(vec2 p){return texture(uN,p);}
float ggx(float nh,float a){float q=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*q*q);}
float ln(float x,float w,float f){return 1.-smoothstep(w-f,w+f,abs(x));}
float shade(vec3 p,vec3 n,float b,float r){vec4 s=uSM*vec4(p+n*b,1.);vec3 c=s.xyz/s.w*.5+.5;if(s.w<0.||c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;
  float a=6.283*h1(vec3(gl_FragCoord.xy,1.)),v=0.;c.z-=.0006;for(int i=0;i<6;i++){float t=a+float(i)*2.4;v+=texture(uSh,vec3(c.xy+vec2(cos(t),sin(t))*r*sqrt((float(i)+.5)/6.),c.z));}return v/6.;}
uniform float uMo;vec3 mir(vec2 off,float sp,float lod){if(uQ>2)return vec3(0);float j=(h1(vec3(gl_FragCoord.xy,3.))-.5)*.7,t=0.;vec3 c=vec3(0);vec2 q=gl_FragCoord.xy/uRes+off;
  for(int i=0;i<7;i++){float k=float(i)-3.+j,w=exp(-k*k*.16);t+=w;c+=w*min(textureLod(uRef,q+vec2(0.,k*sp),lod).rgb,vec3(4.));}return c/t*(1.-uMo);}
`;
  var DOWN = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=vec3(0);vec2 p=uPx;
  c+=texture(uA,q).rgb*4.;c+=texture(uA,q+p).rgb+texture(uA,q-p).rgb+texture(uA,q+vec2(p.x,-p.y)).rgb+texture(uA,q+vec2(-p.x,p.y)).rgb;c*=.125;
  if(uK>0.){c=min(c,vec3(12.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.45,1.6,l);}o=vec4(c,1.);}`;
  var UP = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;
void main(){vec2 p=uPx;vec3 c=texture(uA,q+vec2(-p.x,0)*2.).rgb+texture(uA,q+vec2(p.x,0)*2.).rgb+texture(uA,q+vec2(0,p.y)*2.).rgb+texture(uA,q-vec2(0,p.y)*2.).rgb;
  c+=2.*(texture(uA,q+p).rgb+texture(uA,q-p).rgb+texture(uA,q+vec2(p.x,-p.y)).rgb+texture(uA,q+vec2(-p.x,p.y)).rgb);o=vec4(c/12.,1.);}`;
  var FIN = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uA,uB,uN;uniform float uT,uExp,uTall,uCl,uCz,uCalm,uAa,uGl,uGx,uBar;uniform vec2 uRes,uPx;
float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec3 film(vec3 x){x*=mat3(.842,.0784,.0793,.0423,.8785,.0793,.0424,.0784,.8791);
  x=clamp((log2(max(x,1e-7))+12.4739)/16.5,0.,1.);vec3 a=x*x,b=a*a;
  x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
  x=pow(max(x,0.),vec3(1.3));float l=dot(x,vec3(.2126,.7152,.0722));x=l+1.18*(x-l);
  return max(x*mat3(1.1969,-.0980,-.0990,-.0529,1.1519,-.0990,-.0530,-.0980,1.1511),0.);}
/* the cloud the camera passes through: three depths that grow past it */
vec4 cloud(vec2 p){float s=0.,l=0.;for(int i=0;i<3;i++){float f=fract(uCz+float(i)/3.),w=sin(f*3.1416);vec2 u=p*exp(-f*2.2)*.55+float(i)*.37;
  float n=texture(uN,u).r*.55+texture(uN,u*2.3+.3).g*.3+texture(uN,u*5.1).b*.15;s+=n*w;l+=w*(texture(uN,u*.8+vec2(.02,.05)).r-n);}
  return vec4(vec3(.020,.029,.050)*(.55+.9*s/1.9)+vec3(.02,.024,.032)*l*1.5+vec3(.05,.03,.012)*smoothstep(.7,.0,length(p))*.5*uCl,s/1.9);}
float lu(vec3 c){float l=dot(c,vec3(.3,.6,.1));return l/(.18+l);}
/* a short blur along an edge, only where there is one */
vec3 soft(vec2 p){vec3 m=texture(uA,p).rgb;if(uAa<.5)return m;vec2 h=uPx*.5;float a=lu(texture(uA,p-h).rgb),b=lu(texture(uA,p+vec2(h.x,-h.y)).rgb),c=lu(texture(uA,p+vec2(-h.x,h.y)).rgb),d=lu(texture(uA,p+h).rgb),e=lu(m),
  lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.10))return m;
  vec2 g=vec2(c+d-a-b,a+c-b-d);g=clamp(g/(min(abs(g.x),abs(g.y))+.02),-6.,6.)*uPx;
  vec3 u=.5*(texture(uA,p-g*.167).rgb+texture(uA,p+g*.167).rgb),v=.5*u+.25*(texture(uA,p-g*.5).rgb+texture(uA,p+g*.5).rgb);float l=lu(v);return l<lo||l>hi?u:v;}
void main(){vec2 k_=q;float gb=0.;if(uGl>0.){float y=(q.x-.5)*.9+(q.y-.5)*.35-uGx;gb=exp(-y*y*9.)*uGl;k_+=vec2(y,y*.4)*gb*.05;}
  vec3 c=soft(k_)+texture(uB,k_).rgb*.16;c+=vec3(.011,.016,.026)*gb*(.55+.45*sin((q.x*.9+q.y*.35)*9.));
  if(uCl>0.){vec4 k=cloud((q-.5)*vec2(uRes.x/uRes.y,1.));c=mix(c,k.rgb,smoothstep(1.-uCl*1.25,1.25-uCl*1.25,k.a));}
  vec2 v=q-vec2(.5,.52);float vg=1.-dot(v*vec2(.95,.75),v*vec2(.95,.75))*1.05;
  /* the quiet corner for the words, and a calm strip for the menu. uBar: the part a phone's address bar can cover */
  float t=uTall>.5?1.-.8*smoothstep(.36,.05,q.y)*(1.-.8*step(.001,uBar)*smoothstep(uBar+.01,uBar*.2,q.y)):1.-.72*smoothstep(.75,.1,length((q-vec2(.1,.12))*vec2(1.,1.15)));
  t=mix(1.,t,uCalm)*(1.-.45*smoothstep(.86,1.,q.y));vec2 lw=(q-vec2(.5,.30))*vec2(2.4,6.5);t*=1.-.62*(1.-uCalm)*exp(-dot(lw,lw));
  c/=1.+9.*smoothstep(.85,.96,q.y)*max(c.r,max(c.g,c.b)); /* nothing bright behind the menu */
  c=film(c*uExp*vg*t);
  float g=h(gl_FragCoord.xy+fract(uT*7.13)*311.)+h(gl_FragCoord.yx+fract(uT*3.7)*173.)-1.;
  c+=g*(.012+.022*sqrt(max(c.g,0.))*(1.-c.g));o=vec4(c,1.);}`;

  /* ---------- small helpers ---------- */
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function mul(a, b) { var o = new Float32Array(16), i, j; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; }
  function look(e, t, up) {
    var z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross(up || [0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function invert(m) {
    var r = new Float32Array(16), a = [], i, j, k, f;
    for (i = 0; i < 4; i++) { a[i] = []; for (j = 0; j < 4; j++) { a[i][j] = m[j * 4 + i]; a[i][j + 4] = i === j ? 1 : 0; } }
    for (i = 0; i < 4; i++) {
      for (k = i, j = i + 1; j < 4; j++) if (Math.abs(a[j][i]) > Math.abs(a[k][i])) k = j;
      f = a[i]; a[i] = a[k]; a[k] = f; f = a[i][i]; for (j = 0; j < 8; j++) a[i][j] /= f;
      for (k = 0; k < 4; k++) if (k !== i) { f = a[k][i]; for (j = 0; j < 8; j++) a[k][j] -= f * a[i][j]; }
    }
    for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) r[j * 4 + i] = a[i][j + 4];
    return r;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(t) { return t * t * (3 - 2 * t); }
  function rng(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function prog(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); });
    gl.linkProgram(p);
    return { p: p, u: {} };
  }
  function bad(o) {
    if (gl.getProgramParameter(o.p, gl.LINK_STATUS)) { /* its names are looked up now, not in the first picture */
      for (var i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS), a; i--;) { a = gl.getActiveUniform(o.p, i).name; o.u[a] = gl.getUniformLocation(o.p, a); } return ''; }
    return gl.getProgramInfoLog(o.p) + gl.getAttachedShaders(o.p).map(function (s) { return gl.getShaderInfoLog(s) || ''; }).join('');
  }
  var cur;
  function use(o) { cur = o; gl.useProgram(o.p); }
  function loc(n) { var u = cur.u; return n in u ? u[n] : (u[n] = gl.getUniformLocation(cur.p, n)); }
  function f1(n, x) { gl.uniform1f(loc(n), x); }
  function i1(n, x) { gl.uniform1i(loc(n), x); }
  function v2(n, x, y) { gl.uniform2f(loc(n), x, y); }
  function v3(n, a) { gl.uniform3fv(loc(n), a); }
  function v4(n, a) { gl.uniform4fv(loc(n), a); }
  function m4(n, a) { gl.uniformMatrix4fv(loc(n), false, a); }

  function tex(w, h, f, lin, mips) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, f, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function target(w, h, f, depth) {
    var o = { w: w, h: h, t: tex(w, h, f, true, depth > 1 ? depth : 1), f: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0);
    if (depth) { o.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.d); }
    return o;
  }
  function drop(o) { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.d) gl.deleteRenderbuffer(o.d); if (o.c) gl.deleteRenderbuffer(o.c); gl.deleteFramebuffer(o.f); }
  /* a mirror picture is done: its depth is not needed any more, its smaller copies are */
  function ripe(o) { gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); bind(4, o.t); gl.generateMipmap(gl.TEXTURE_2D); }
  function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  function flow(k, p) { /* a smooth path through keys [p, value, value...]: no overshoot, no corner */
    var n = k.length, i = 0, m = k[0].length, o = [], j; if (p <= k[0][0]) return k[0].slice(1); if (p >= k[n - 1][0]) return k[n - 1].slice(1);
    while (p > k[i + 1][0]) i++;
    function d(a, b, c) { return (k[b][c] - k[a][c]) / (k[b][0] - k[a][0]); }
    function s(q, c) { if (!q || q === n - 1) return 0; var a = d(q - 1, q, c), b = d(q, q + 1, c); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }
    var h = k[i + 1][0] - k[i][0], t = (p - k[i][0]) / h, u = t * t, w = u * t;
    for (j = 1; j < m; j++) o.push((2 * w - 3 * u + 1) * k[i][j] + (w - 2 * u + t) * h * s(i, j) + (3 * u - 2 * w) * k[i + 1][j] + (w - u) * h * s(i + 1, j));
    return o;
  }
  function step(a, b, x) { return ease(clamp((x - a) / (b - a))); }

  /* ---------- shapes: place, direction, and u v part ---------- */
  function face(v, a, b, c, d, part) { /* a quad, seen anticlockwise */
    var e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = norm(cross(e, f));
    [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]].forEach(function (k) { v.push(k[0][0], k[0][1], k[0][2], n[0], n[1], n[2], k[1], k[2], part || 0); });
  }
  /* a block with its own size at the bottom and the top: x half width, z from and to */
  function block(v, y0, y1, x0, x1, z0, z1, z2, z3, part) {
    var a = [[-x0, y0, z1], [x0, y0, z1], [x0, y0, z0], [-x0, y0, z0]], b = [[-x1, y1, z3], [x1, y1, z3], [x1, y1, z2], [-x1, y1, z2]];
    for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; face(v, a[i], a[j], b[j], b[i], part); }
    face(v, b[0], b[1], b[2], b[3], part);
  }
  function boxMesh() { var v = []; block(v, 0, 1, 0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0); face(v, [-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], 0); return v; }
  function cylMesh(top) {
    var v = [], n = 18;
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.28319, b = (i + 1) / n * 6.28319, p = [Math.sin(a) / 2, Math.cos(a) / 2], q = [Math.sin(b) / 2, Math.cos(b) / 2];
      var s = v.length; face(v, [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0] * top, 1, q[1] * top], [p[0] * top, 1, p[1] * top], 0);
      for (var k = s; k < v.length; k += 9) { var l = Math.hypot(v[k], v[k + 2]) || 1; if (top) { v[k + 3] = v[k] / l; v[k + 4] = 0; v[k + 5] = v[k + 2] / l; } else v[k + 4] = 0.49; }
      if (top) [[0, 1, 0], [p[0], 1, p[1]], [q[0], 1, q[1]]].forEach(function (c) { v.push(c[0], c[1], c[2], 0, 1, 0, 0, 0, 0); });
    }
    return v;
  }
  function carMesh() {
    var v = [];
    block(v, 0.32, 0.72, 0.88, 0.9, -2.2, 2.2, -2.25, 2.2, 0);
    block(v, 0.72, 0.95, 0.9, 0.8, -2.25, 2.2, -2.15, 1.75, 0);
    block(v, 0.95, 1.42, 0.78, 0.6, -1.95, 0.95, -1.35, 0.1, 1);
    block(v, 1.4, 1.46, 0.6, 0.57, -1.35, 0.12, -1.3, 0.05, 0);
    block(v, 0.02, 0.6, 0.86, 0.86, -1.75, -1.1, -1.75, -1.1, 4); block(v, 0.02, 0.6, 0.86, 0.86, 1.1, 1.75, 1.1, 1.75, 4);
    [-0.62, 0.62].forEach(function (x) {
      var s = v.length; block(v, 0.56, 0.76, 0.2, 0.2, 2.1, 2.26, 2.1, 2.24, 2); block(v, 0.66, 0.84, 0.22, 0.22, -2.3, -2.1, -2.28, -2.1, 3);
      for (; s < v.length; s += 9) v[s] += x;
    });
    return v;
  }
  /* a tree one metre high: trunk, limbs, and leaf clusters on a few rounded masses. Scaled by its instance */
  function treeMesh() {
    var v = [], r = rng(11), i, k;
    function limb(a, b, w) { var d = [b[0] - a[0], 0, b[2] - a[2]], q = w * 0.6;
      [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (c, j, s) { var e = s[(j + 1) % 4]; face(v, [a[0] + c[1] * w, a[1], a[2] + c[0] * w], [a[0] + e[1] * w, a[1], a[2] + e[0] * w], [b[0] + e[1] * q, b[1], b[2] + e[0] * q], [b[0] + c[1] * q, b[1], b[2] + c[0] * q], 1); }); return d; }
    limb([0, 0, 0], [0.01, 0.42, 0], 0.024);
    var lumps = [[0, 0.78, 0, 0.22]];
    for (i = 0; i < 6; i++) { var a = i * 1.047 + r() * 0.6, d = 0.16 + r() * 0.1; lumps.push([Math.cos(a) * d, 0.5 + r() * 0.2, Math.sin(a) * d, 0.15 + r() * 0.06]); }
    lumps.forEach(function (l) {
      limb([0.01, 0.36, 0], [l[0] * 0.8, l[1], l[2] * 0.8], 0.011);
      for (k = 0; k < 16; k++) {
        var z = r() * 2 - 1, t = r() * 6.283, s = Math.sqrt(1 - z * z), n = [s * Math.cos(t), z * 0.85 + 0.12, s * Math.sin(t)], rr = l[3] * (0.62 + 0.4 * r());
        var c = [l[0] + n[0] * rr, l[1] + n[1] * rr, l[2] + n[2] * rr], x = norm(cross(n, [r() - 0.5, r(), r() - 0.5])), y = cross(norm(n), x), w = 0.07 + r() * 0.035, at = v.length;
        var P = function (p, q) { return [c[0] + (x[0] * p + y[0] * q) * w, c[1] + (x[1] * p + y[1] * q) * w, c[2] + (x[2] * p + y[2] * q) * w]; };
        face(v, P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), 0);
        var m = norm([c[0], (c[1] - 0.6) * 1.2, c[2]]); for (; at < v.length; at += 9) { v[at + 3] = m[0] * 0.6 + n[0] * 0.4; v[at + 4] = m[1] * 0.6 + n[1] * 0.4; v[at + 5] = m[2] * 0.6 + n[2] * 0.4; v[at + 8] = r() * 0.3; }
      }
    });
    return v;
  }
  function mesh(v) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b: b, n: v.length / 9 }; }
  /* a batch: one shape, many instances of 12 numbers: x y z turn, size and surface, colour and seed */
  function batch(m, list, dyn) {
    var o = { m: m, n: list.length / 12, a: gl.createVertexArray(), b: gl.createBuffer(), d: new Float32Array(list) };
    gl.bindVertexArray(o.a); gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    for (var i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, o.d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindVertexArray(null); return o;
  }
  function draw(o) { if (!o.n) return; gl.bindVertexArray(o.a); gl.drawArraysInstanced(gl.TRIANGLES, 0, o.m.n, o.n); }


  var OBJV = HEAD + `
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aU;
layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;
uniform mat4 uVP;uniform float uT;
out vec3 P,L,N,NL,U;flat out vec3 S,C;flat out float M,R;
void main(){vec3 p=aP*i1.xyz;float c=cos(i0.w),s=sin(i0.w);
  if(i1.w>19.5&&aU.z<.5)p.xz+=vec2(sin(uT*.9+i2.w*40.+aP.y*9.),cos(uT*.7+i2.w*30.+aP.x*9.))*.05*aP.y;
  L=p;NL=aN;N=normalize(vec3(c*aN.x+s*aN.z,aN.y,c*aN.z-s*aN.x)/vec3(1.));
  P=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)+i0.xyz;S=i1.xyz;C=i2.rgb;M=i1.w;R=i2.w;U=aU;gl_Position=uVP*vec4(P,1.);}`;

  function proj(ty, asp, sx, sy, n, f) { return new Float32Array([1 / (ty * asp), 0, 0, 0, 0, 1 / ty, 0, 0, -sx, -sy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); }
  /* shapes that more than one world uses */
  var shapes = {};
  function shape(k, f) { return shapes[k] || (shapes[k] = mesh(f())); }
  function box() { return shape('b', boxMesh); }
  function cyl() { return shape('c', function () { return cylMesh(1); }); }
  function quad() { return shape('q', function () { var q = []; face(q, [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], 0); return q; }); }
  function common(vp, t, q, w, h, sm) { m4('uVP', vp); if (sm) m4('uSM', sm); v3('uCam', cam); f1('uT', t); i1('uQ', q); v2('uRes', w, h); i1('uN', 0); i1('uSh', 3); i1('uRef', 4); }
  /* smooth noise that repeats: three layers per channel */
  function noiseData() {
    var i, r = rng(5), n = new Uint8Array(256 * 256 * 4), raw = new Float32Array(256 * 256 * 4);
    /* smooth noise that repeats: three layers per channel */
    for (var ch = 0; ch < 4; ch++) [[16, 0.5], [32, 0.3], [64, 0.2]].forEach(function (l) {
      var c = l[0], g = []; for (i = 0; i < c * c; i++) g[i] = r();
      for (var y = 0; y < 256; y++) for (var x = 0; x < 256; x++) {
        var fx = x / 256 * c, fy = y / 256 * c, ix = fx | 0, iy = fy | 0, u = ease(fx - ix), v = ease(fy - iy), jx = (ix + 1) % c, jy = (iy + 1) % c;
        raw[(y * 256 + x) * 4 + ch] += l[1] * mix(mix(g[iy * c + ix], g[iy * c + jx], u), mix(g[jy * c + ix], g[jy * c + jx], u), v);
      }
    });
    for (i = 0; i < raw.length; i++) n[i] = Math.max(0, Math.min(255, ((raw[i] - 0.5) * 1.55 + 0.5) * 255));
    return n;
  }
  function noise() {
    T.n = tex(256, 256, gl.RGBA8, true, 8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, got.n); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  }
  function depthTex(n) { var t = tex(n, n, gl.DEPTH_COMPONENT24, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return t; }

  /* ---------- the world: one skin of 13 by 7 tiles that is a globe, a flat relief map, or loose pieces ---------- */
  /* the site's own outline of the land: 12 rings of longitude and latitude */
  var LAND = [
    [[-168, 66], [-162, 70], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-55, 52], [-66, 45], [-76, 35], [-81, 25], [-82, 30], [-90, 29], [-97, 26], [-97, 20], [-90, 16], [-83, 9], [-78, 8], [-87, 13], [-105, 20], [-112, 30], [-118, 34], [-124, 40], [-124, 48], [-135, 58], [-152, 60], [-165, 62]],
    [[-52, 60], [-44, 60], [-20, 70], [-18, 80], [-40, 83], [-62, 81], [-72, 77], [-55, 68]],
    [[-78, 8], [-60, 10], [-50, 0], [-35, -6], [-40, -22], [-48, -28], [-58, -38], [-65, -42], [-68, -55], [-74, -50], [-72, -30], [-71, -18], [-77, -10], [-81, -4], [-78, 2]],
    [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [0, 50], [5, 53], [8, 57], [5, 62], [15, 69], [28, 71], [40, 68], [60, 70], [80, 73], [105, 78], [140, 73], [160, 70], [180, 68], [178, 64], [163, 60], [156, 51], [142, 47], [135, 43], [129, 35], [122, 40], [121, 31], [118, 24], [110, 20], [106, 10], [100, 13], [103, 2], [98, 8], [97, 17], [92, 22], [88, 22], [80, 15], [77, 8], [73, 20], [66, 25], [57, 25], [50, 30], [56, 26], [59, 22], [52, 16], [44, 12], [38, 20], [33, 30], [35, 36], [27, 37], [26, 41], [20, 40], [15, 38], [18, 45], [12, 44], [8, 44], [3, 42], [0, 39], [-6, 36]],
    [[-17, 21], [-16, 14], [-12, 7], [-5, 5], [6, 4], [9, 4], [9, -1], [12, -6], [14, -17], [17, -29], [20, -35], [26, -34], [33, -27], [35, -20], [40, -15], [40, -5], [44, 2], [51, 12], [43, 11], [39, 17], [33, 28], [32, 31], [20, 32], [10, 37], [0, 36], [-6, 36], [-10, 30]],
    [[114, -22], [122, -17], [131, -11], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [131, -31], [115, -34]],
    [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
    [[-6, 50], [2, 51], [0, 54], [-3, 58], [-6, 57]],
    [[130, 31], [135, 34], [141, 36], [142, 41], [140, 40], [132, 34]],
    [[95, 5], [106, -6], [115, -8], [118, -4], [110, -1], [103, 1]],
    [[109, 1], [117, 7], [119, 1], [116, -4], [111, -3]],
    [[167, -46], [174, -41], [178, -38], [173, -35], [170, -44]]
  ];
  var LON = 32.6, LAT = 0.3; /* the one place */
  var MID = 11, OFF = (LON - MID) / 57.29578; /* the last map is cut in the Bering Strait, where no land is; so the one place stands OFF to the right of its middle */
  var Map = (function () {
    /* made once: height, land, city lights, distance from the coast */
    var MAPF = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uA,uN;
float h2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p,int c){return texture(uN,p)[c];}
float rid(vec2 p){float a=0.,w=.5;for(int i=0;i<6;i++){float v=1.-min(abs(textureLod(uN,p,2.).g-.5)*3.6,1.);a+=w*v*v;w*=.6+.5*v;p=p*2.+.17;w*=.41;}return a;}
void main(){vec2 u=q*vec2(4.,2.);
  vec2 w=(vec2(n(u,0),n(u+.5,1))-.5)*.010+(vec2(n(u*4.,1),n(u*4.+.3,2))-.5)*.006+(vec2(n(u*15.,2),n(u*15.+.3,3))-.5)*.0026;w.y*=2.;
  float m=textureLod(uA,q+w,1.).r,d=0.;for(int i=3;i<7;i++)d+=textureLod(uA,q+w*.5,float(i)).r;d*=.25;
  float land=smoothstep(.44,.56,m),in_=smoothstep(.5,1.,d);
  float belt=smoothstep(.50,.80,n(q*vec2(3.,2.)+.2,3)),r=rid(q*vec2(5.,3.)+(vec2(n(u*2.,1),n(u*2.,3))-.5)*.12)*1.02;
  float h=land*(.10+.10*in_+(.06+.94*belt*in_)*pow(r*.95,1.5)+.03*n(u*8.,0));
  h+=(1.-land)*(.045*smoothstep(0.,.5,d)+.03*r*r);
  /* towns: more of them near water and between the cold and the dry */
  float la=(q.y-.5)*180.,pop=land*smoothstep(75.,50.,abs(la))*(.18+.55*smoothstep(8.,42.,la)*smoothstep(66.,48.,la)+.2*smoothstep(40.,10.,abs(la)))*(.35+1.3*smoothstep(.98,.6,d))*smoothstep(.25,.7,n(q*vec2(9.,5.),2))*(1.-belt*in_*.7),l=0.;
  for(int s=0;s<3;s++){float g=s==0?170.:s==1?380.:760.;vec2 c=q*vec2(g*2.,g),b=floor(c);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 k=b+vec2(x,y);float e=h2(k+float(s)*71.);
    if(e<pop*(s==0?.5:s==1?.8:1.)){vec2 v=c-k-vec2(h2(k+9.1),h2(k+3.7));l+=(s==0?1.:s==1?.6:.35)*(.4+e*3.)*exp(-dot(v,v)*(s==0?26.:15.));}}}
  o=vec4(h,land,min(l,1.)*land,d);}`;
    var SHAPE = `const float D=.0174533;uniform float uC,uL0,uE2,uH;
vec3 bend(vec2 a,float h){vec2 k=a*uC*.5;float s=sin(k.x),r=sin(k.y);
  return vec3(cos(k.y*2.)*sin(k.x*2.),sin(k.y*2.),-2.*(r*r*cos(k.x*2.)+s*s))/uC+h*vec3(cos(k.y*2.)*sin(k.x*2.),sin(k.y*2.),cos(k.y*2.)*cos(k.x*2.));}`;
    var V = HEAD + SHAPE + `layout(location=0) in vec3 aP;uniform mat4 uVP;uniform sampler2D uM;uniform float uPl,uX;out vec3 P,E,O,U;out vec2 Q;out float K;flat out vec2 I;flat out float Z;
void main(){
  if(uX>.5){ /* the sea goes on past the border of the map: one large sheet just under it */
    P=vec3((aP.xy-.5)*120.,-.0128);Q=P.xy/vec2(6.2832,3.1416)+.5;Q.x+=uL0/360.;E=vec3(1,0,0);O=vec3(0,1,0);U=vec3(0,0,1);K=0.;I=vec2(0);Z=0.;gl_Position=uVP*vec4(P,1.);return;}
  vec2 t=vec2(gl_InstanceID%13,gl_InstanceID/13);vec2 a=clamp(vec2(-195.+30.*(t.x+aP.x),-105.+30.*(t.y+aP.y)),vec2(-180,-90),vec2(180,90));
  Q=vec2((a.x+uL0)/360.+.5,a.y/180.+.5);vec3 r=fract(sin(vec3(t.x*12.9+t.y*78.2,t.x*39.3+t.y*11.1,t.x*7.1+t.y*57.7))*4375.5)-.5;
  if(t==vec2(uPl,3.))r=vec3(0.,0.,.55);
  float h=textureLod(uM,Q,1.).r*uH,z=aP.z;K=z;h=mix(h,-.055,z);
  vec2 b=a*D;P=bend(b,h);E=normalize(bend(b+vec2(.004,0),0.)-bend(b-vec2(.004,0),0.));O=normalize(bend(b+vec2(0,.004),0.)-bend(b-vec2(0,.004),0.));
  if(abs(a.y)>89.)E=vec3(cos(b.x*uC),0,-sin(b.x*uC));
  U=normalize(cross(E,O));vec2 c=(t-vec2(6.,3.))*D*30.;
  vec3 g=vec3(c,0.);P.xy-=c*uE2;float s=sin(r.x*uE2*.22),y=sin(r.y*uE2*.22);P.z+=(P.x*s+P.y*y)*uE2;P.xy=P.xy+c*uE2*1.17;P.z+=r.z*uE2*.42;
  U=normalize(U-vec3(s,y,0.)*uE2);I=t;Z=r.z;gl_Position=uVP*vec4(P,1.);}`;
    var F = HEAD + BASE + `in vec3 P,E,O,U;in vec2 Q;in float K;flat in vec2 I;flat in float Z;uniform sampler2D uM;uniform float uC,uE2,uH,uX,uSea;uniform vec3 uLg;out vec4 o;
void main(){vec3 V=uCam-P;float ds=length(V);V/=ds;vec3 Lm=uLg;
  if(K>.001){/* the cut side of a piece: strata, a warm line under the skin */
    vec3 n=normalize(cross(dFdx(P),dFdy(P)));float y=K,s=nz(vec2(Q.x*22.+Q.y*13.,y*.35)).r;
    float d=max(dot(n,Lm),0.);vec3 c=mix(vec3(.05,.055,.066),vec3(.018,.02,.026),y)*(.6+.8*s)*(d*1.6+.10)+vec3(1.,.55,.13)*.5*exp(-y*16.)*uE2;o=vec4(c*(1.-y*.6),1.);return;}
  vec2 px=vec2(1./2048.,1./1024.);float cl=max(cos((Q.y-.5)*3.1416),.12),lod=0.;
  vec2 bo=vec2(3.1416,1.5708)-abs(P.xy);float eb=mix(1.,smoothstep(0.,.10,min(bo.x,bo.y)),uSea);
  vec4 m=texture(uM,Q);if(uX>.5){vec2 q=Q-P.xy/vec2(6.2832,3.1416)+clamp(P.xy,vec2(-3.1385,-1.569),vec2(3.1385,1.569))/vec2(6.2832,3.1416);m=vec4(0,0,0,textureLod(uM,q,1.).a*exp(-3.*length(max(-bo,0.))));eb=0.;}float land=m.g;
  vec2 dq=vec2(textureLod(uM,Q+vec2(px.x,0),lod).r-textureLod(uM,Q-vec2(px.x,0),lod).r,textureLod(uM,Q+vec2(0,px.y),lod).r-textureLod(uM,Q-vec2(0,px.y),lod).r);dq*=eb;
  float fine=smoothstep(2.5,.3,ds);dq+=fine*land*.02*(vec2(nz(Q*vec2(80.,40.)).r-nz(Q*vec2(80.,40.)+vec2(.012,0)).r,nz(Q*vec2(80.,40.)).r-nz(Q*vec2(80.,40.)+vec2(0,.012)).r));
  float k=mix(cl,1.,1.-uC);vec3 n=normalize(U-(E*dq.x/k+O*dq.y)*uH/(2.*px.x*6.2832)*mix(.80,1.4,uC));
  /* the relief shades itself: a few steps towards the light */
  vec2 l2=vec2(dot(Lm,E)/k,dot(Lm,O));float lz=dot(Lm,U),sh=1.;vec2 st=l2*.0016;float h0=m.r;
  if(uX<.5)for(int i=1;i<8;i++){float f=float(i)*1.4;float hh=textureLod(uM,Q+st*f*vec2(1.,2.),0.).r;sh=min(sh,1.-smoothstep(0.,.05,hh-h0-lz*f*.0016*6.2832/uH-.01));}
  float ndl=mix(.62,.50,uC)*max(dot(n,Lm),0.)*mix(1.,sh,.85)*smoothstep(-.02,.12,lz);
  vec3 al=mix(vec3(.085,.092,.098),vec3(.135,.125,.11),smoothstep(.2,.5,m.r)*.7+.3*nz(Q*vec2(12.,6.)).b);
  float la=abs(Q.y-.5)*180.,vv=nz(Q*vec2(7.,4.)).a;al*=mix(vec3(1.),mix(vec3(1.45,1.22,.88),vec3(.50,.62,.46),smoothstep(.35,.65,vv+.35*(1.-smoothstep(6.,14.,la))+.25*smoothstep(30.,42.,la)-.30*smoothstep(12.,20.,la)*smoothstep(34.,26.,la))),.75*(1.-smoothstep(.35,.6,m.r)));
  float ice=smoothstep(.62,.80,abs(Q.y-.5)*2.+.1*(nz(Q*vec2(16.,8.)).r-.5));al=mix(al,vec3(.36,.40,.45),max(ice*.75,smoothstep(.62,.9,m.r)*.6));
  float shelf=smoothstep(.02,.5,m.a);
  vec3 sea=mix(vec3(.0022,.0055,.0125),vec3(.006,.019,.034),shelf*shelf)*(.9+.2*nz(Q*vec2(6.,3.)).g);
  vec3 H=normalize(Lm+V),wn=normalize(U+(vec3(nz(Q*vec2(90.,45.)).rg-.5,0.))*.05*(.3+uC));
  vec3 c=mix(sea*(ndl*2.+.35),al*(ndl*2.1+vec3(.028,.040,.066)*1.5),land);
  c+=(1.-land)*vec3(.55,.70,1.)*ggx(max(dot(wn,H),0.),.34)*mix(.045,.05,uC)*max(lz,0.);
  float fr=pow(1.-max(dot(U,V),0.),3.);
  c+=(1.-land)*fr*vec3(.02,.034,.06)*.6;
  /* a fine lit edge where land meets water */
  c+=vec3(.05,.075,.12)*.45*smoothstep(.0,.5,land)*(1.-smoothstep(.5,1.,land))*(1.-uC*.6);
  /* towns at night */
  float li=texture(uM,Q).b*(1.-uX),big=textureLod(uM,Q,3.).b*(1.-uX),day=ndl*.6*uC;
  c+=(vec3(1.,.56,.20)*li*li*2.6+vec3(1.,.47,.14)*big*mix(.95,.6,uC))*(1.-day)*(1.-.25*uE2);
  /* clouds and air, only while it is a globe */
  float g=smoothstep(.55,1.,uC);if(g>0.){vec2 w=vec2(Q.x+uT*.0006,Q.y)*vec2(5.,2.5);vec2 a=w*vec2(.6,1.)+(nz(w*.4).rg-.5)*.10;float d=nz(a*.6).r*.5+nz(a*1.7).g*.28+nz(a*4.3).b*.14+nz(a*9.).a*.08;
    float b=smoothstep(.50,.86,d+.07*sin(Q.y*25.));b*=b*(3.-2.*b);c=mix(c,vec3(.30,.35,.44)*(max(lz+.08,0.)*.72+.010),b*.75*g);
    float a2=pow(1.-max(dot(U,V),0.),2.6);c+=vec3(.09,.24,.62)*a2*(.07+.95*smoothstep(-.25,.7,lz))*g;c+=vec3(.9,.42,.12)*a2*a2*.42*smoothstep(.25,.0,abs(lz+.02))*g;}
  /* the pieces lift a little into the light */
  c*=1.+uE2*Z*.5;
  o=vec4(c,uX>.5?uSea:1.);}`;
    var SKY = HEAD + BASE + `in vec2 q;out vec4 o;uniform mat4 uInv;uniform vec3 uLg;uniform float uC;
void main(){vec4 a=uInv*vec4(q*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam),c=vec3(.0012,.0018,.0034)+vec3(.004,.007,.014)*pow(nz(d.xy*.35+.1).r*.6+nz(d.yx*.9).g*.3,3.);
  vec2 s=d.xy/max(abs(d.z),.2)*120.,i=floor(s);float e=h1(vec3(i,7.));vec2 j=s-i-vec2(h1(vec3(i,1.)),h1(vec3(i,2.)))*.8-.1;
  c+=step(.955,e)*exp(-dot(j,j)*190.)*mix(vec3(.55,.72,1.),vec3(1.,.85,.65),h1(vec3(i,4.)))*pow((e-.955)*22.,2.)*1.1;
  float g=smoothstep(.6,1.,uC);if(g>0.){vec3 r=uCam-vec3(0,0,-1);float b=dot(r,d);vec3 n=r-d*b;float x=length(n)-1.;n/=length(n);
    float w=smoothstep(-.75,.85,dot(n,normalize(uLg-d*dot(uLg,d))));
    c+=g*(vec3(.10,.27,.70)*exp(-max(x,0.)*30.)*.62+vec3(.25,.45,.9)*exp(-max(x,0.)*110.)*.8)*w*w*step(b,0.);}
  o=vec4(c,1.);}`;
    /* beacons: a thin column of light, a hot foot and a slow ring */
    var BV = HEAD + `layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;uniform mat4 uVP;uniform vec3 uCam;uniform float uBk,uT,uS;out vec2 q;flat out float A,R;flat out int K;
void main(){float a=smoothstep(i0.w,i0.w+.06,uBk);K=int(aP.z);A=a;R=i0.z;q=aP.xy;vec3 p=vec3(i0.xy,.02);
  if(K==0){p.x+=aP.x*.010*uS;p.z+=(aP.y*.5+.5)*(.16+.3*i0.z)*a;}
  else p.xy+=aP.xy*(.05+.05*i0.z)*uS*1.5;gl_Position=uVP*vec4(p,1.);}`;
    var BF = HEAD + `in vec2 q;flat in float A,R;flat in int K;uniform float uT;out vec4 o;void main(){vec3 c=vec3(1.,.50,.10);float v;
  if(K==0){v=exp(-q.x*q.x*9.)*pow(max(.5-q.y*.5,0.),1.6)*.42;}else{float r=length(q),f=fract(uT*.22+R*7.);v=exp(-r*r*110.)*1.1+exp(-pow((r-f*.9)*16.,2.))*(1.-f)*.28+exp(-r*4.5)*.10*(1.-r);v*=step(r,1.);}
  o=vec4(c*v*A,0.);}`;

    var o = { p: null }, vao, count, bv, bn, pts = [];
    o.make = function () { return { map: prog(V, F), msky: prog(FSV, SKY), bak: prog(FSV, MAPF), bea: prog(BV, BF) }; };
    var lc;
    o.steps = [function () {
      var c = lc = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 2048; c.height = 1024; x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024); x.fillStyle = '#fff';
      LAND.forEach(function (r) { x.beginPath(); r.forEach(function (a) { x.lineTo((a[0] + 180) / 360 * 2048, (a[1] + 90) / 180 * 1024); }); x.fill(); });
    }, function () {
      var c = lc; T.k = tex(2048, 1024, gl.RGBA8, true, 9); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    }, function () {
      T.m = tex(2048, 1024, gl.RGBA8, true, 9); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      var af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameteri(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.m, 0); gl.viewport(0, 0, 2048, 1024); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      use(P.bak); bind(0, T.k); bind(1, T.n); i1('uA', 0); i1('uN', 1); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteFramebuffer(f); bind(0, T.m); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteTexture(T.k);
    }, function () {
      /* where a light may stand: points of the site's dot grid that fall on land */
      var d = lc.getContext('2d').getImageData(0, 0, 2048, 1024).data, r = rng(9); lc = null; pts = [];
      for (var la = -50; la < 70; la += 2.5) for (var lo = -170; lo < 180; lo += 2.5 / Math.cos(la / 57.3)) if (r() < 0.085 && d[(((la + 90) / 180 * 1024 | 0) * 2048 + ((lo + 180) / 360 * 2048 | 0)) * 4] > 128) { var dl = ((lo - LON + 540) % 360) - 180; pts.push((((lo - MID + 540) % 360) - 180) / 57.29578, la / 57.29578, r(), 0.12 + 0.75 * Math.min(1, Math.hypot(dl, la) / 150) + r() * 0.1); }
      pts = [OFF, LAT / 57.3, 1, 0].concat(pts);
    }, function () {
      var n = small ? 16 : 28, v = [], i, j; function q(a, b, c, d) { v.push.apply(v, a.concat(b, c, a, c, d)); }
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) q([i / n, j / n, 0], [(i + 1) / n, j / n, 0], [(i + 1) / n, (j + 1) / n, 0], [i / n, (j + 1) / n, 0]);
      for (i = 0; i < n; i++) { var a = i / n, b = (i + 1) / n; q([a, 0, 1], [b, 0, 1], [b, 0, 0], [a, 0, 0]); q([b, 1, 1], [a, 1, 1], [a, 1, 0], [b, 1, 0]); q([0, b, 1], [0, a, 1], [0, a, 0], [0, b, 0]); q([1, a, 1], [1, b, 1], [1, b, 0], [1, a, 0]); }
      count = v.length / 3; vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      bv = gl.createVertexArray(); gl.bindVertexArray(bv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); v = [];
      [0, 1].forEach(function (k) { v.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, -1, k, 1, 1, k, -1, 1, k); }); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1); bn = pts.length / 4; gl.bindVertexArray(null);
    }];
    /* p, then eye x y z, target x y z, lens shift x y */
    var KEY = [[0, 0, 0.25, 2.0, 0, -0.02, -1, 0, 0.0], [0.03, 0, 0.3, 2.2, 0, -0.02, -1, 0.02, 0.02], [0.07, 0.35, 0.5, 3.1, 0, 0, -1, 0.3, 0.06], [0.092, 0.2, 0.2, 3.7, 0, 0, -0.8, 0.26, 0.08],
      [0.14, 0, -2.5, 4.9, 0, 0, 0, 0.1, 0.16], [0.172, 0.1, -2.6, 4.7, 0, 0, 0, 0.1, 0.16], [0.22, 1.15, -3.1, 4.9, 0.05, 0.02, 0, 0.17, 0.15], [0.25, 1.0, -2.6, 3.7, 0.03, 0.02, 0.05, 0.13, 0.12], [0.274, 0.12, -0.3, 0.75, 0, 0.003, 0.23, 0.02, 0.03], [0.292, 0, -0.03, 0.29, 0, 0.005, 0.23, 0, 0]];
    /* the way back: up from the one place, until the map with its sea fills the window. On a tall screen it is shown larger
       than the screen is wide, and drifts slowly from side to side */
    function home(p, t, e2) {
      var asp = W / H, ty = tall ? 0.5 : 0.36, u = clamp((asp - 0.46) / 0.9), D = Math.max(mix(4.3, 6.5, u) / (2 * ty * asp), 2.9 / (2 * ty)), f = tall ? 1.12 : Math.max(1, 1.62 / asp), x = OFF + 0.17 * 0.5236 * e2, m = Math.sin((t - 40) * 0.05) * 0.8 * (1 - u) * step(0.972, 0.995, p), sx = tall ? 0 : 0.03, sy = tall ? 0.25 : 0.09;
      return flow([[0.925, x, -0.02, 0.1, x, 0.005, 0, 0, 0], [0.945, x, -0.35 * f, f, x, 0.005, 0, 0.02, 0.02], [0.968, OFF * 0.45, -0.26 * D, D * 0.68, OFF * 0.45, 0.1, 0, sx, sy * 0.8], [0.99, m, 0.17 - 0.20 * D, D * 0.98, m, 0.17, 0, sx, sy], [1, m, 0.17 - 0.19 * D, D * 0.98, m, 0.17, 0, sx, sy]], p);
    }
    o.draw = function (p, t, dst, w, h) {
      var back = p > 0.6, asp = W / H, e1 = back ? 1 : step(0.088, 0.134, p), e2 = back ? 1 - step(0.945, 0.975, p) : step(0.178, 0.216, p), k = back ? home(p, t, e2) : flow(KEY, p), sea = back ? step(0.956, 0.982, p) : 0;
      var far = back ? 1 : tall ? mix(1.12, 1.75, e1 * (1 - step(0.24, 0.27, p))) : Math.max(1, 1.62 / asp), ty = tall ? 0.5 : 0.36;
      if (tall && !back) { k[6] *= 0.1; k[7] = 0.16 * step(0.02, 0.05, p) + 0.02; }
      cam = [k[0] * far, k[1] * far, k[5] + (k[2] - k[5]) * far]; cam[0] += Math.sin(t * 0.09) * 0.02 * k[2] * 0.3; cam[1] += Math.sin(t * 0.07 + 1) * 0.012 * k[2] * 0.3;
      var vp = mul(proj(ty, asp, k[6], k[7], 0.02, 60), look(cam, [k[3], k[4], k[5]])), c = Math.max(0.002, 1 - e1), lg = norm([-0.80, 0.42 + 0.1 * e1, mix(-0.02, 0.36, e1)]);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); clear(dst, w, h);
      bind(0, T.n); bind(5, T.m);
      use(P.map); common(vp, t, level, w, h); i1('uM', 5); f1('uC', c); f1('uL0', back ? MID : LON - (1 - step(0.02, 0.12, p)) * (62 + (t - 40) * 0.9)); f1('uPl', back ? 7 : 6); f1('uSea', sea); f1('uX', 0); f1('uE2', e2); f1('uH', mix(0.016, 0.05, e1)); v3('uLg', lg);
      gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, count, 91);
      function sheet() { f1('uX', 1); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, count, 1); }
      if (sea === 1) sheet(); else {
      use(P.msky); common(vp, t, 3, w, h); m4('uInv', invert(vp)); f1('uC', c); v3('uLg', lg); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (sea > 0) { /* the stars go under as the sea comes up */ use(P.map); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); sheet(); gl.depthMask(true); gl.disable(gl.BLEND); } }
      if (back) { use(P.bea); m4('uVP', vp); v3('uCam', cam); f1('uT', t); f1('uS', tall ? 1.5 : 1); f1('uBk', clamp((p - 0.94) / 0.042)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(bv); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, bn); gl.depthMask(true); gl.disable(gl.BLEND); }
    };
    return o;
  })();

  /* ---------- people: one body made from soft rounded forms, skinned over fifteen bones. Nobody real: every figure is
     put together from numbers. Feet are planted on the floor first, and the body is carried over them ---------- */
  var People = (function () {
    /* joints of the body as it is made: arms a little out, feet a little apart. Metres, facing z plus, left is x plus */
    var LA = 0.36, UP = 0.285, FO = 0.255, TH = 0.421, SH = 0.417, sL = Math.sin(LA), cL = Math.cos(LA);
    function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    var HIP = [0.088, 0.92, 0], KNEE = [0.098, 0.50, 0.012], ANK = [0.104, 0.085, -0.015], SHO = [0.176, 1.42, -0.012], ELB = add(SHO, [sL, -cL, 0], UP), WRI = add(ELB, [sL, -cL, 0.10], FO / Math.hypot(1, 0.1)), HD = norm([sL, -cL, 0.14]), BACK0 = [0, 1.06, -0.005], NECK = [0, 1.50, -0.012];

    /* ---- the form, as a distance. Half of it is enough: left and right are the same ---- */
    function sm(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
    function key(k, y) { var i = 0, n = k.length - 1, t, a, b, o = []; if (y <= k[0][0]) return k[0]; if (y >= k[n][0]) return k[n]; while (y > k[i + 1][0]) i++; a = k[i]; b = k[i + 1]; t = ease((y - a[0]) / (b[0] - a[0])); for (i = 0; i < a.length; i++) o[i] = mix(a[i], b[i], t); return o; }
    /* a trunk with its own width and depth at every height */
    function loft(k, x, y, z) { var q = key(k, y), u = Math.abs(x) / q[1], v = Math.abs(z - q[3]) / q[2], l = Math.pow(Math.pow(u, 2.3) + Math.pow(v, 2.3), 1 / 2.3), d = (l - 1) * Math.min(q[1], q[2]), e = Math.max(k[0][0] - y, y - k[k.length - 1][0]); return e > 0 ? Math.max(d, e) : Math.max(d, e * 1.2); }
    /* a limb from a to b with its own thickness along the way */
    function limb(p, a, b, k, flat) { var d = sub(b, a), l = Math.hypot(d[0], d[1], d[2]), q = sub(p, a), t = dot(q, d) / l, c = Math.max(k[0][0], Math.min(k[k.length - 1][0], t)), r = key(k, c)[1], w = add(q, d, -c / l); if (flat) w[flat - 1] /= key(k, c)[2]; return (Math.hypot(w[0], w[1], w[2]) - r) * (flat ? 0.7 : 1); }
    function egg(x, y, z, cx, cy, cz, a, b, c) { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; var l = Math.hypot(x, y, z); return (l - 1) * Math.min(a, b, c) * (l > 1 ? 1.15 : 1); }
    var TOPM = [[0.822, 0.170, 0.129, -0.008], [0.93, 0.168, 0.128, -0.007], [1.05, 0.151, 0.113, 0.004], [1.18, 0.158, 0.116, 0.004], [1.30, 0.170, 0.122, 0], [1.38, 0.166, 0.112, -0.008], [1.44, 0.114, 0.084, -0.016], [1.475, 0.070, 0.069, -0.016], [1.495, 0.058, 0.060, -0.016]],
      TOPW = [[0.832, 0.170, 0.131, -0.012], [0.93, 0.163, 0.126, -0.010], [1.07, 0.124, 0.098, 0.004], [1.18, 0.136, 0.106, 0.006], [1.28, 0.146, 0.126, 0.014], [1.37, 0.146, 0.104, -0.004], [1.43, 0.104, 0.078, -0.014], [1.472, 0.061, 0.062, -0.016], [1.490, 0.051, 0.053, -0.016]],
      LEGK = [[-0.02, 0.083], [0.14, 0.084], [0.34, 0.064], [0.43, 0.059], [0.53, 0.063], [0.68, 0.056], [0.82, 0.056]],
      ARMK = [[-0.005, 0.051], [0.09, 0.053], [0.24, 0.046], [0.30, 0.0455], [0.40, 0.043], [0.515, 0.036]];
    var g = [0, 0, 0, 0, 0]; /* jacket, trousers, skin, hair, shoes */
    function form(x0, y, z, b) {
      var x = Math.abs(x0), p = [x, y, z], w = b.w, d, e, k;
      /* trousers: seat and legs */
      d = 9; if (y < 1.05) { d = sm(egg(x, y, z, 0.056, 0.905, -0.018, 0.098, 0.115, 0.104), limb(p, HIP, KNEE.length && [0.106, 0.08, -0.008], LEGK), 0.05);
        k = Math.exp(-(y - 0.12) * (y - 0.12) * 260) + 0.6 * Math.exp(-(y - 0.49) * (y - 0.49) * 180); d += Math.sin(y * 118 + z * 26 + x * 30) * 0.0030 * k; d = Math.max(d, 0.045 - y + z * 0.10) + 0.036 * ssm(0.785, 0.85, y); } g[1] = d;
      /* jacket or shirt: trunk, shoulders, sleeves */
      d = 9; if (y > 0.76) { d = loft(w ? TOPW : TOPM, x, y, z); e = limb(p, w ? [0.158, 1.412, -0.012] : SHO, add(WRI, HD, -0.034), ARMK) + (w ? 0.006 : 0);
        k = Math.exp(-(y - ELB[1]) * (y - ELB[1]) * 190); e += Math.sin(y * 92 - x * 40 + z * 70) * 0.0020 * k; if (w) e += 0.007 * ssm(1.34, 1.42, y); if (b.cap) d -= 0.009 * ssm(0.892, 0.905, y) * ssm(0.004, -0.010, x - 0.210 + 0.042 * ssm(1.15, 1.30, y) + 0.036 * ssm(1.26, 1.38, y)) * ssm(1.468, 1.45, y); e += (w ? 0.013 : 0.006) * ssm(1.33, 1.42, y); d = sm(d, e, 0.085);
        k = Math.exp(-(y - 1.04) * (y - 1.04) * 120) * (x < 0.19 ? 1 : 0); d += Math.sin(y * 78 + x * 34 * (z > 0 ? 1 : -1)) * 0.0024 * k; } g[0] = d;
      /* skin: head, neck, hands */
      d = 9; if (y > 1.4) { d = sm(egg(x, y, z, 0, 1.657, -0.004, 0.0745, 0.094, 0.093), egg(x, y, z, 0, 1.590, 0.030, 0.053, 0.068, 0.064), 0.05); d = sm(d, limb(p, [0, 1.44, -0.016], [0, 1.58, -0.002], [[0, w ? 0.05 : 0.058], [0.14, w ? 0.043 : 0.052]]), 0.03);
        d = sm(d, limb(p, [0, 1.640, 0.088], [0, 1.603, 0.104], [[0, 0.008], [0.04, 0.0125]]), 0.018); d = sm(d, egg(x, y, z, 0.075, 1.627, -0.008, 0.010, 0.028, 0.017), 0.012); d += 0.006 * Math.exp(-((x - 0.032) * (x - 0.032) + (y - 1.642) * (y - 1.642)) * 2600) * (z > 0.05 ? 1 : 0); }
      else if (x > 0.2 && y < 1.0) { e = [0, 0, 1]; k = add(WRI, HD, 0.02); d = limb(p, add(WRI, HD, -0.03), add(WRI, HD, 0.03), [[0, 0.027], [0.05, 0.029]]);
        d = sm(d, limb(p, k, add(WRI, HD, 0.092), [[0, 0.0155, 1.7], [0.03, 0.0155, 2.4], [0.07, 0.014, 2.8]], 3), 0.03); var q = add(add(WRI, HD, 0.165), [-0.012, 0, 0.012], 1); d = sm(d, limb(p, add(WRI, HD, 0.088), q, [[0, 0.0145, 2.7], [0.05, 0.0145, 2.6], [0.074, 0.0135, 2.4]], 3), 0.014);
        d = sm(d, limb(p, add(add(WRI, HD, 0.03), e, 0.02), add(add(WRI, HD, 0.10), e, 0.048), [[0, 0.013], [0.075, 0.010]]), 0.018); } g[2] = d;
      /* hair, or a cap over it */
      d = 9; if (y > 1.45) { e = egg(x, y, z, 0, 1.660, -0.009, 0.085, 0.106, 0.103); k = (z * 0.78 - (y - (w ? 1.652 : 1.664)) - 0.03 * ssm(0.05, 0.07, x) * ssm(-0.05, -0.02, z)) * 0.75; d = Math.max(e + 0.011 * (1 - ssm(0, 0.03, -k)), k); if (w) { d = Math.max(d, 1.555 - y); d = sm(d, limb(p, [0, 1.70, -0.10], [0, 1.50, -0.135], [[0, 0.026], [0.04, 0.020], [0.09, 0.031], [0.16, 0.024], [0.21, 0.010]]), 0.014); }
        if (b.cap) { e = egg(x, y, z, 0, 1.672, -0.004, 0.094, 0.108, 0.111); d = Math.min(d, sm(Math.max(e, 1.676 - y + z * 0.17), egg(x, y, z, 0, 1.700, 0.118, 0.066, 0.010, 0.078), 0.012)); } } g[3] = d;
      /* shoes */
      d = 9; if (y < 0.2) { var u = (z - 0.045), hw = 0.043 - 0.006 * Math.cos(u * 26) + (u > 0.08 ? -(u - 0.08) * 0.16 : 0), top = z < -0.02 ? 0.088 : 0.088 - Math.min(1, (z + 0.02) / 0.15) * 0.036; d = Math.max(Math.pow(Math.pow(Math.abs(x - ANK[0] - 0.004 - u * 0.09) / hw, 2.6) + Math.pow(Math.abs(u) / 0.137, 2.6) + Math.pow(Math.abs(y) / top, 2.6), 1 / 2.6) - 1, 0) * 0.04 || (Math.pow(Math.pow(Math.abs(x - ANK[0] - 0.004 - u * 0.09) / hw, 2.6) + Math.pow(Math.abs(u) / 0.137, 2.6) + Math.pow(Math.abs(y) / top, 2.6), 1 / 2.6) - 1) * 0.04; d = Math.max(d, 0.001 - y); d = sm(d, limb(p, ANK, [ANK[0], 0.16, -0.02], [[0, 0.036], [0.07, 0.034]]), 0.02); } g[4] = d;
      return Math.min(g[0], g[1], g[2], g[3], g[4]);
    }
    /* which bones carry a point: two of them and how much the second */
    function bones(x0, y, z, m) {
      var x = Math.abs(x0), r = x0 < 0 ? 3 : 0, p = [x, y, z], q = sub(p, SHO), ax = [sL, -cL, 0], t = dot(q, ax), e = add(q, ax, -t), da = Math.hypot(e[0], e[1], e[2] - Math.max(t - UP, 0) * 0.1);
      if (m === 3 || y > 1.62) return [1, 2, 1];
      if (m === 2 && y < 1.2) return [10 + r, 11 + r, ssm(UP + FO - 0.03, UP + FO + 0.02, t)];
      if (x > 0.09 && y > 0.6 && m !== 1) { var c = t > 0.07 ? 1 - ssm(0.070, 0.098, da) : 1, s = ssm(-0.055, 0.085, q[0] * 0.75 + t * 0.55) * c; if (t > UP + FO - 0.05 && c > 0.4) return [10 + r, 11 + r, ssm(UP + FO - 0.03, UP + FO + 0.02, t)]; if (s > 0.98 || t > 0.2 && s > 0.5) return [9 + r, 10 + r, ssm(UP - 0.055, UP + 0.055, t)]; if (s > 0) return [1, 9 + r, s]; }
      if (y > 1.47) return [1, 2, ssm(1.485, 1.565, y)];
      if (y > 0.99) return [0, 1, ssm(0.98, 1.20, y)];
      if (y > 0.62) return [0, 3 + r, ssm(0.985, 0.80, y) * (y > 0.70 ? mix(1, ssm(-0.012, 0.045, x), ssm(0.70, 0.78, y)) : 1) * (m ? 1 : 0.62)];
      if (y > 0.3) return [3 + r, 4 + r, ssm(0.565, 0.435, y)];
      return [4 + r, 5 + r, m === 4 ? ssm(0.125, 0.085, y) : ssm(0.10, 0.04, y) * 0.6];
    }
    function ssm(a, b, x) { return ease(clamp((x - a) / (b - a))); }

    /* ---- from the form to a skin: a net of points over a fine grid, a few layers per call so no frame has to wait ---- */
    function build(o, cs) { /* o: form(x y z), vert(x y z n) gives eight numbers, box, sym, rows a step */
      var B = o.box, nx = o.sym ? 2 * Math.ceil(B[1] / cs) + 1 : Math.ceil((B[1] - B[0]) / cs) + 1, hx = o.sym ? (nx - 1) / 2 : -B[0] / cs, i0 = o.sym ? hx : 0, y0 = B[2], z0 = B[4], ny = Math.ceil((B[3] - y0) / cs) + 1, nz = Math.ceil((B[5] - z0) / cs) + 1, f = o.form, D = null, id = {}, V = [], I = [], st = [], n = 0, R = o.rows || 6, hz = nz >> 3 << 2;
      function at(i, j, k) { return (j * nz + k) * nx + i; }
      function layer(a, h) { /* a block far from the skin is left empty */
        if (!D) { D = new Float32Array(nx * ny * nz).fill(1); id = {}; V = []; I = []; n = 0; }
        for (var K = h ? hz : 0; K < (h ? nz : hz); K += 4) for (var X = i0; X < nx; X += 4) { var c = f((X + 1.5 - hx) * cs, y0 + (a + 1.5) * cs, z0 + (K + 1.5) * cs); if (Math.abs(c) > cs * 5.5) { if (c < 0) for (var u = 0; u < 64; u++) put(X + (u & 3), a + (u >> 2 & 3), K + (u >> 4), -1); continue; }
          for (var w = 0; w < 8; w++) { /* the same once more with its eight halves: only what is close to the skin is worked out point by point */
            var P = X + (w & 1) * 2, Q = a + (w & 2), S = K + (w >> 2) * 2; c = f((P + 0.5 - hx) * cs, y0 + (Q + 0.5) * cs, z0 + (S + 0.5) * cs); if (Math.abs(c) > cs * 3.2) { for (u = 0; u < 8; u++) put(P + (u & 1), Q + (u >> 1 & 1), S + (u >> 2), c); continue; }
            for (var v = 0; v < 8; v++) { var i = P + (v & 1), j = Q + (v >> 1 & 1), k = S + (v >> 2); if (i < nx && j < ny && k < nz) put(i, j, k, f((i - hx) * cs, y0 + j * cs, z0 + k * cs)); } } }
      }
      function put(i, j, k, d) { if (i < nx && j < ny && k < nz) { D[at(i, j, k)] = d; if (o.sym) D[at(2 * hx - i, j, k)] = d; } }
      function net(a, e, hf) {
        for (var j = a; j < Math.min(e, ny - 1); j++) for (var k = hf ? hz : 0; k < (hf ? nz - 1 : hz); k++) for (var i = i0; i < nx - 1; i++) { /* half of it, where left and right are the same: the other half is its mirror picture */
          var q = at(i, j, k), c = [], u, s = 0, x = 0, y = 0, z = 0, m = 0; for (u = 0; u < 8; u++) { c[u] = D[q + (u & 1) + (u & 2 ? nz * nx : 0) + (u & 4 ? nx : 0)]; if (c[u] < 0) s++; } if (!s || s === 8) continue;
          for (u = 0; u < 8; u++) for (var w = 1; w < 8; w <<= 1) if (!(u & w) && c[u] < 0 !== c[u | w] < 0) { var t = c[u] / (c[u] - c[u | w]); x += (u & 1) + (w === 1 ? t : 0); y += (u >> 1 & 1) + (w === 2 ? t : 0); z += (u >> 2 & 1) + (w === 4 ? t : 0); m++; }
          x = (i - hx + x / m) * cs; y = y0 + (j + y / m) * cs; z = z0 + (k + z / m) * cs;
          var h = o.h || 0.004, d = f(x, y, z), G = norm([f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)]); if (!(G[0] * G[0] >= 0)) G = [0, 0, 1]; d = Math.max(-cs * 0.6, Math.min(cs * 0.6, d)); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d;
          var A = o.ao || 0.07, ao = clamp(f(x + G[0] * A, y + G[1] * A, z + G[2] * A) / A) * 0.6 + clamp(f(x + G[0] * A * 0.36, y + G[1] * A * 0.36, z + G[2] * A * 0.36) / A / 0.36) * 0.4; f(x, y, z);
          if (o.turn) { var U = o.turn, t3 = function (a, b, c) { return [0, 1, 2].map(function (e) { return U[0][e] * a + U[1][e] * b + U[2][e] * c; }); }; V.push.apply(V, t3(x, y, z).concat(t3(G[0], G[1], G[2]), ao)); } else V.push(x, y, z, G[0], G[1], G[2], ao); V.push.apply(V, o.vert(x, y, z)); id[q] = n++;
          if (o.sym) { V.push(-x, y, z, -G[0], G[1], G[2], ao); V.push.apply(V, o.vert(-x, y, z)); id[at(nx - 2 - i, j, k)] = n++; }
        }
      }
      function weave(a, e) {
        var ax = [1, nz * nx, nx], J = o.J = a ? o.J : []; for (var j = Math.max(a, 1); j < Math.min(e, ny - 1); j++) for (var k = 1; k < nz - 1; k++) for (var i = 1; i < nx - 1; i++) { var q = at(i, j, k); for (var b = 0; b < 3; b++) { var s = D[q] < 0; if (s === D[q + ax[b]] < 0) continue; var u = ax[(b + 1) % 3], v = ax[(b + 2) % 3], c = [id[q - u - v], id[q - v], id[q], id[q - u]]; (c.some(function (e) { return o.part && V[e * 14 + 12] + V[e * 14 + 13] > 0; }) ? J : I).push(c[0], c[1], c[2], c[0], c[2], c[3]); } }
        if (e >= ny) { o.n0 = I.length; I = I.concat(J); D = id = o.J = null; }
      }
      for (var a = 0; a < ny; a += 4) (function (a) { st.push(function () { layer(a, 0); }, function () { layer(a, 1); }); })(a);
      for (a = 0; a < ny; a += R) (function (a) { st.push(function () { net(a, a + R, 0); }, function () { net(a, a + R, 1); }); })(a);
      for (a = 0; a < ny; a += 4) (function (a) { st.push(function () { weave(a, a + 4); }); })(a);
      st.push(function () { mesh_(o.id, V, I, o.n0); V = I = null; });
      return st;
    }
    function mesh_(id, V, I, n0) {
      if (WK) { V = new Float32Array(V); I = new Uint16Array(I); postMessage({ id: id, V: V, I: I, n0: n0 }, [V.buffer, I.buffer]); return; }
      var o = { a: gl.createVertexArray(), n: I.length, n0: n0 }, s = 56; gl.bindVertexArray(o.a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V.buffer ? V : new Float32Array(V), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(function (q) { gl.enableVertexAttribArray(q[0]); gl.vertexAttribPointer(q[0], q[1], gl.FLOAT, false, s, q[2]); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.buffer ? I : new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); G[id] = o;
    }

    /* ---- close by: a head and hands of their own, on a finer net, and collar, cuffs and cap as thin turned rings ---- */
    function sx(a, b, k) { return -sm(-a, -b, k); }
    var HL = [[-90, 1.574], [-55, 1.584], [-30, 1.602], [-14, 1.650], [4, 1.662], [11, 1.628], [22, 1.630], [31, 1.668], [42, 1.702], [58, 1.719], [90, 1.713]], hv = 0, ev = 0;
    /* f: jaw, nose width, nose length, lips, brow, cheek, chin, hair, tail */
    function face(x0, y, z, f) {
      var x = Math.abs(x0), p = [x, y, z], d, e, k, h;
      d = sm(egg(x, y, z, 0, 1.668, -0.013, 0.0715, 0.084, 0.092), egg(x, y, z, 0, 1.620, 0.014, 0.0635 * f.wide, 0.086, 0.070), 0.04);
      if (y < 1.67) { d = sm(d, limb(p, [0.050 * f.jaw, 1.582, -0.004], [0.014, 1.536, 0.066], [[0, 0.015], [0.09, 0.0125]]), 0.034); d = sm(d, egg(x, y, z, 0, 1.534, 0.074, 0.019 * f.jaw, 0.0135, 0.0125 * f.chin), 0.02);
        d = sm(d, egg(x, y, z, 0.033 * f.wide, 1.585, 0.034, 0.021, 0.032, 0.036), 0.034);
        k = limb(p, [0, 1.40, -0.024], [0, 1.575, -0.016], [[0, 0.055 * f.neck], [0.1, 0.050 * f.neck], [0.17, 0.050]]); k = sm(k, limb(p, [0.050, 1.60, -0.022], [0.014, 1.442, 0.022], [[0, 0.009], [0.16, 0.007]]), 0.022); if (f.neck > 0.95) k = sm(k, egg(x, y, z, 0, 1.492, 0.030, 0.009, 0.012, 0.008), 0.012); d = sm(d, k, 0.016); }
      if (z > 0.02 && y < 1.70) {
        d = sm(d, egg(x, y, z, 0.039, 1.6125, 0.051, 0.0195, 0.013, 0.021 * f.cheek), 0.030); d = sm(d, limb(p, [0.007, 1.6545, 0.0815], [0.046, 1.6575, 0.062], [[0, 0.0080 * f.brow], [0.04, 0.0070 * f.brow]]), 0.02);
        d = sx(d, -egg(x, y, z, 0.030, 1.6385, 0.0955, 0.0185, 0.0105, 0.0165), 0.014); d = sm(d, Math.hypot(x - 0.0315, y - 1.6385, z - 0.0655) - 0.0142, 0.005);
        k = f.nose; d = sm(d, limb(p, [0, 1.650, 0.080], [0, 1.604, 0.090 + f.len], [[0, 0.0062], [0.047, 0.0088 * k]]), 0.013); d = sm(d, egg(x, y, z, 0, 1.6005, 0.0925 + f.len, 0.0095 * k, 0.0082, 0.0092), 0.007); d = sm(d, egg(x, y, z, 0.0112 * k, 1.5985, 0.0855 + f.len * 0.6, 0.0066, 0.0066, 0.0088), 0.006); d = sx(d, -egg(x, y, z, 0.0060 * k, 1.5915, 0.0895 + f.len * 0.6, 0.0034, 0.0042, 0.0058), 0.003);
        d = sm(d, egg(x, y, z, 0, 1.572, 0.071, 0.027, 0.019, 0.0175), 0.016); k = f.lip; d = sm(d, limb(p, [0, 1.5752, 0.0885], [0.021, 1.5716, 0.0775], [[0, 0.0040 * k], [0.024, 0.0018]]), 0.005); d = sm(d, limb(p, [0, 1.5658, 0.0872], [0.017, 1.5686, 0.0790], [[0, 0.0050 * k], [0.02, 0.0024]]), 0.005);
        d = sx(d, -(limb(p, [0, 1.5710, 0.0945], [0.0245, 1.5719, 0.0815], [[0, 0.0016], [0.03, 0.0016]])), 0.0035); d = sx(d, -egg(x, y, z, 0, 1.5575, 0.0945, 0.017, 0.0042, 0.0085), 0.008); }
      /* the ear stands off toward the back: a rim, a hollow, a lobe */
      ev = 0; hv = Math.hypot(Math.max(Math.abs(y - 1.627) - 0.024, 0), Math.max(Math.abs(z + 0.012 + (y - 1.627) * 0.26) - 0.012, 0)); if (x > 0.045 && y > 1.57 && y < 1.68 && z < 0.035 && z > -0.055) { k = z + 0.008 + (y - 1.627) * 0.26; h = x - 0.0715 + Math.min(k, 0.01) * 0.34; e = egg(h, y, k, 0.004, 1.627, -0.004, 0.0060, 0.0285, 0.0170 - Math.max(0, 1.62 - y) * 0.22); e = sx(e, -egg(h, y, k, 0.0110, 1.6215, 0.0005, 0.0068, 0.0135, 0.0085), 0.003); e = sx(e, -egg(h, y, k, 0.0110, 1.6410, -0.0035, 0.0050, 0.0095, 0.0085), 0.003); e = Math.max(e, hv - 0.002); if (e < d + 0.002) ev = 1; d = sm(d, e, 0.007); }
      /* hair grows out of the skin to its own thickness, so there is no edge to see, only a line where it begins */
      k = y - key(f.hl || HL, Math.atan2(z + 0.012, x) * 57.3)[1]; h = ssm(-0.001, 0.014, hv); hv = Math.min(k, hv * 1.4 - 0.004); if (y < 1.55) hv = -0.03; d -= f.hair * ssm(-0.004, 0.036, Math.min(k, y < 1.55 ? -1 : 1)) * h * (1 + 0.35 * ssm(1.70, 1.75, y));
      if (f.tail) { e = sm(egg(x, y, z, 0, 1.692, -0.108, 0.024, 0.022, 0.020), limb(p, [0, 1.690, -0.118], [0, 1.500, -0.140], [[0, 0.013], [0.03, 0.019], [0.09, 0.024], [0.16, 0.018], [0.20, 0.006]]), 0.008); if (e < d + 0.003) hv = 0.05; d = sm(d, e, 0.006); }
      return Math.max(d, 1.428 - y);
    }
    /* a hand by itself: x toward the thumb, y along the fingers, z out of the palm. Each finger has three links */
    var FB = [[0.0290, 0.088, 0, 0.041, 0.025, 0.020, 0.0082, 0.09], [0.0095, 0.092, -0.0015, 0.045, 0.028, 0.021, 0.0084, 0.02], [-0.0100, 0.089, 0, 0.042, 0.026, 0.021, 0.0080, -0.05], [-0.0280, 0.080, 0.002, 0.033, 0.020, 0.018, 0.0071, -0.13]],
      GR = { r: [[0.14, 0.27, 0.16], [0.20, 0.32, 0.20], [0.26, 0.37, 0.22], [0.31, 0.41, 0.24], [[0.62, 0.70, 0.34], [0.30, 0.90, 0.30], [0.12, 0.95, 0.28]]], g: [[1.12, 1.46, 0.80], [1.16, 1.50, 0.84], [1.20, 1.52, 0.86], [1.26, 1.52, 0.86], [[0.46, 0.74, 0.50], [-0.02, 0.66, 0.75], [-0.42, 0.72, 0.52]]], t: [[0.34, 0.70, 0.36], [0.36, 0.76, 0.40], [0.38, 0.76, 0.40], [0.36, 0.66, 0.36], [[0.66, 0.68, 0.30], [0.36, 0.90, 0.22], [0.20, 0.96, 0.20]]] };
    function grip(k) { var o = GR[k].slice(0, 4).map(function (c, i) { var b = FB[i], q = k === 'g' ? 0 : 1, p = [b[0], b[1] - q * 0.010, b[2]], a = 0, s = [], j; for (j = 0; j < 3; j++) { a += c[j]; var u = norm([Math.sin(b[7]) * Math.max(Math.cos(a), 0.0), Math.cos(a), Math.sin(a)]), l = b[3 + j] * (1 + q * 0.16), e = add(p, u, l); s.push([p, e, [0, Math.sin(a), -Math.cos(a)], b[6] * (1 - j * 0.07), l]); p = e; } return s; }), p = [0.021, 0.026, 0.010], s = [];
      GR[k][4].forEach(function (u, j) { u = norm(u); var l = [0.041, 0.031, 0.024][j], e = add(p, u, l), n = [0.62, 0, -0.78]; n = norm(add(n, u, -dot(n, u))); s.push([p, e, n, [0.0125, 0.0098, 0.0092][j], l]); p = e; }); o.push(s); return o; }
    function seg(p, s, a) { var d = sub(s[1], s[0]), q = sub(p, s[0]), t = clamp(dot(q, d) / (s[4] * s[4])), w = add(q, d, -t), r = s[3] * (1 - 0.10 * t + 0.008 * Math.cos(t * 6.283)); return Math.hypot(w[0], w[1], w[2]) - r; }
    function hand(x, y, z, H) {
      var p = [x, y, z], d = limb(p, [0, -0.06, 0], [0, 0.014, 0], [[0, 0.0220, 1.22], [0.074, 0.0195, 1.30]], 1), i, f = 9, e, j; if (d > 0.2) return d;
      for (i = 0; i < 4; i++) d = sm(d, limb(p, [FB[i][0] * 0.42, 0.012, -0.001], add(H[i][0][0], [0, -1, 0], 0.004), [[0, 0.0140], [0.075, 0.0112]]), 0.012);
      d = sm(d, egg(x, y, z, 0.0235, 0.042, 0.0095, 0.0165, 0.027, 0.0125), 0.012); d = sm(d, egg(x, y, z, -0.0235, 0.036, 0.007, 0.012, 0.030, 0.0115), 0.012);
      for (i = 0; i < 5; i++) { e = 9; for (j = 0; j < 3; j++) e = sm(e, seg(p, H[i][j]), 0.007); if (i === 4) d = sm(d, e, 0.012); else f = Math.min(f, e); }
      return Math.max(sm(d, f, 0.006), -0.030 - y);
    }
    /* nails, the folds over the joints, and how red a place is */
    function detail(p, H) { var b = 9, o = [0, 0, 0, 0]; H.forEach(function (F, i) { F.forEach(function (s, j) { var e = seg(p, s); if (e > b) return; b = e; var d = sub(s[1], s[0]), q = sub(p, s[0]), t = dot(q, d) / (s[4] * s[4]), w = add(q, d, -t), h = dot(w, s[2]) / s[3], l = Math.hypot(w[0], w[1], w[2]) / s[3], v = Math.sqrt(Math.max(l * l - h * h, 0)); if (e > 0.004) return;
      if (j === 2) { o[0] = ssm(0.86, 0.72, v) * ssm(0.38, 0.50, t) * ssm(1.42, 1.25, t) * ssm(0.25, 0.45, h); o[2] = ssm(0.5, 1.1, t); }
      if (h > 0) o[1] = (Math.abs(t) < 0.16 && j ? Math.exp(-Math.pow(t / 0.09, 2)) : 0) + (t > 0.86 && j < 2 ? Math.exp(-Math.pow((t - 1) / 0.09, 2)) : 0); if (!j) o[2] = Math.max(o[2], Math.exp(-t * t * 9) * (h > 0 ? 0.7 : 0.2)); }); }); return o; }
    /* rings: [centre x y z, half width, half depth, tilt], from the outside round to the inside */
    function turned(V, I, rows, n, put, back) { var o = V.length / 14, i, j, s = 0, C = [0, 0, 0]; for (i = 0; i < n; i++) C = add(C, put(i / n, 1).p, 1 / n); for (j = 0; j < rows; j++) for (i = 0; i <= n; i++) { var e = 0.004, a = put(i / n, j), b = put(i / n + e, j), c = put(i / n, Math.min(j + 0.02, rows - 1)), d = put(i / n, Math.max(j - 0.02, 0)), N = norm(cross(sub(b.p, a.p), sub(c.p, d.p))); if (back === undefined && j === 1) s += dot(N, sub(a.p, C)); if (back) N = [-N[0], -N[1], -N[2]]; V.push(a.p[0], a.p[1], a.p[2], -N[0], -N[1], -N[2], a.ao, a.b[0], a.b[1], a.b[2], a.m[0], 0, 0, a.m[1]); if (i < n && j < rows - 1) { var q = o + j * (n + 1) + i; I.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } } if (s > 0) for (i = o * 14; i < V.length; i += 14) for (j = 3; j < 6; j++) V[i + j] *= -1; }
    function lerpRow(R, j) { var i = Math.min(Math.floor(j), R.length - 2), t = j - i; return R[i].map(function (v, k) { return mix(v, R[i + 1][k], t); }); }
    function rings(b) {
      var V = [], I = [], w = b.w, T = 6.28319, C = w ? [[1.446, 0.076, 0.072], [1.472, 0.062, 0.064], [1.499, 0.0590, 0.0615], [1.503, 0.0570, 0.0595], [1.499, 0.0550, 0.0575], [1.462, 0.050, 0.053]] : [[1.448, 0.088, 0.082], [1.474, 0.0705, 0.0725], [1.503, 0.0660, 0.0690], [1.507, 0.0640, 0.0670], [1.503, 0.0618, 0.0648], [1.462, 0.055, 0.058]];
      turned(V, I, 6, 40, function (u, j) { var c = lerpRow(C, j), a = u * T, s = Math.sin(a), k = Math.cos(a), z = k * c[2] - 0.016; return { p: [s * c[1], c[0] - (z + 0.016) * 0.30 - 0.004 * Math.exp(-Math.pow(s / 0.12, 2)) * (k > 0 ? 1 : 0), z], ao: j > 3 ? 0.25 : 0.95, b: [1, 2, 0.12], m: [1, 0] }; });
      var ax = norm(add(HD, [0, 0, 0], 0)), zf = norm(add([0, 0, 1], ax, -ax[2])), xf = cross(ax, zf), K = [[-0.075, 0.0385, 0.0385], [-0.03, 0.0372, 0.0360], [-0.012, 0.0375, 0.0350], [0.004, 0.0372, 0.0345], [0.006, 0.0350, 0.0325], [0.003, 0.0335, 0.0310], [-0.03, 0.028, 0.025]];
      /* the hem of the jacket */
      var TK = w ? TOPW : TOPM, HM = [[0.900, -0.006], [0.862, 0.0035], [0.812, 0.0055], [0.809, 0.003], [0.814, -0.003], [0.850, -0.012]]; turned(V, I, 6, 56, function (u, j) { var c = lerpRow(HM, j), q = key(TK, Math.max(c[0], 0.83)), a = u * T, s = Math.sin(a), k = Math.cos(a), e = Math.pow(Math.pow(Math.abs(s), 2.3) + Math.pow(Math.abs(k), 2.3), -1 / 2.3), x = s * e * (q[1] + c[1]), z = q[3] + k * e * (q[2] + c[1]), B = bones(x, Math.max(c[0], 0.82), z, 0); return { p: [x, c[0] + Math.sin(a * 5 + 1) * 0.0015, z], ao: j > 3 ? 0.15 : 0.82, b: B, m: [1, 0] }; });
      [1, -1].forEach(function (q) { turned(V, I, 7, 24, function (u, j) { var c = lerpRow(K, j), a = u * T, s = w ? 0.9 : 1, p = add(add(add(WRI, ax, c[0]), zf, Math.sin(a) * c[1] * s), xf, Math.cos(a) * c[2] * s); return { p: [p[0] * q, p[1], p[2]], ao: j > 3 ? 0.12 : 0.95, b: [q > 0 ? 10 : 13, 0, 0], m: [1, 0] }; }); });
      if (b.cap) { /* crown, the turned-in edge, and the peak */
        turned(V, I, 15, 48, function (u, j) { var a = u * T, s = Math.sin(a), k = Math.cos(a), t = clamp((j - 2) / 12), r = j < 2 ? 0.93 + j * 0.03 : Math.pow(1 - Math.pow(t, 2.15), 1 / 2.0), z = k * 0.1015, y0 = 1.687 + z * 0.17, x = s * 0.0800; r = Math.max(r, 0.0005); return { p: [x * r, j < 2 ? y0 + 0.012 - j * 0.010 : y0 + (1.772 - y0) * t * (1 - 0.0 * t), z * r - 0.010], ao: j < 2 ? 0.3 : 1, b: [1, 2, 1], m: [0, 1] }; });
        [0, 1].forEach(function (lo) { turned(V, I, 9, 24, function (u, j) { var v = (u - 0.5) * 2, t = j / 8, a = v * 1.12, s = Math.sin(a), k = Math.cos(a), e = Math.pow(Math.max(1 - v * v, 0), 0.55), z = k * 0.1005 - 0.010, y0 = 1.6885 + z * 0.17; return { p: [s * (0.0793 - 0.003 * t), y0 + 0.001 - (t * 0.014 + t * t * 0.010 + v * v * 0.014 * t) * Math.min(1, e * 1.6) - lo * 0.0034 * (1 - t * 0.6) * Math.min(1, e * 2), z + t * 0.070 * e], ao: lo ? 0.35 : 1, b: [1, 2, 1], m: [0, 1] }; }, !lo); }); }
      mesh_('x' + b.n, V, I);
    }

    /* ---- the pose: where every bone goes ---- */
    function rot(y, x, z) { /* turn, then lean forward, then to the side; rows */
      var a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z);
      return [[a * e + b * d * f, -a * f + b * d * e, b * c], [c * f, c * e, -d], [-b * e + a * d * f, b * f + a * d * e, a * c]];
    }
    function ap(R, v) { return [dot(R[0], v), dot(R[1], v), dot(R[2], v)]; }
    function frame3(d, hinge) { var a = norm(d), c = norm(cross(hinge, a)); return [a, cross(a, c), c]; }
    function turnTo(d0, h0, d1, h1) { var A = frame3(d0, h0), B = frame3(d1, h1), R = [[], [], []]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) R[i][j] = B[0][i] * A[0][j] + B[1][i] * A[1][j] + B[2][i] * A[2][j]; return R; }
    function reach(a, b, l, m, pole) { var d = sub(b, a), n = Math.hypot(d[0], d[1], d[2]), c = Math.min(n, (l + m) * 0.999), u = norm(d), k = (l * l - m * m + c * c) / (2 * c), h = Math.sqrt(Math.max(l * l - k * k, 0)), q = norm(add(pole, u, -dot(pole, u))); return [add(add(a, u, k), q, h), add(a, u, c), n / (l + m)]; }
    var M;
    function set(i, R, o0, o1) { var t = sub(o1, ap(R, o0)); for (var k = 0; k < 3; k++) { var q = i * 12 + k * 4; M[q] = R[k][0]; M[q + 1] = R[k][1]; M[q + 2] = R[k][2]; M[q + 3] = t[k]; } }
    function mir1(v) { return [-v[0], v[1], v[2]]; }
    /* s: root [x y z], turn, pelvis [turn lean side], chest, head, feet [[x y z turn pitch]], arms [{to, pole} or {up, out, bend, in}] */
    function pose(s) {
      var P = rot(s.turn + s.pel[0], s.pel[1], s.pel[2]), C = rot(s.turn + s.chest[0], s.chest[1], s.chest[2]), H = rot(s.turn + s.head[0], s.head[1], s.head[2]), hc = [0, 0.94, 0], w = add(s.root, ap(P, sub(BACK0, hc)), 1), n = add(w, ap(C, sub(NECK, BACK0)), 1);
      set(0, P, hc, s.root); set(1, C, BACK0, w); set(2, H, NECK, n);
      [0, 1].forEach(function (i) {
        var f = i ? mir1 : function (v) { return v; }, h = add(s.root, ap(P, sub(f(HIP), hc)), 1), q = s.feet[i], F = rot(q[3], -q[4], 0), fw = ap(rot(q[3] * 0.6 + (s.turn + s.pel[0]) * 0.4, 0, 0), [(i ? -1 : 1) * (s.knee || 0.10), 0, 1]), r = reach(h, q, TH, SH, fw), k = r[0], a = r[1], hg = cross([0, 1, 0], fw);
        set(3 + i * 3, turnTo(sub(f(KNEE), f(HIP)), [1, 0, 0], sub(k, h), hg), f(HIP), h); set(4 + i * 3, turnTo(sub(f(ANK), f(KNEE)), [1, 0, 0], sub(a, k), hg), f(KNEE), k); set(5 + i * 3, F, f(ANK), a);
        var S = add(w, ap(C, sub(f(add(SHO, [-0.016, -0.018, 0], 1)), BACK0)), 1), m = s.arms[i], e, wr, x = i ? -1 : 1, hd;
        if (m.to) { r = reach(S, m.to, UP, FO, m.pole); e = r[0]; wr = r[1]; } else { e = add(S, ap(C, [x * Math.sin(m.out), -Math.cos(m.up) * Math.cos(m.out), Math.sin(m.up) * Math.cos(m.out)]), UP); var b = m.up + m.bend; wr = add(e, ap(C, norm([x * (Math.sin(m.out) - m.in_), -Math.cos(b), Math.sin(b)])), FO); }
        var u = sub(e, S), v = sub(wr, e), g1 = norm(add(cross(norm(u), norm(v)), ap(C, [-1, 0, 0]), 0.06)); hd = m.hand || norm(add(norm(v), ap(C, [0, -0.25, 0]), m.to ? 0 : 0.4));
        set(9 + i * 3, turnTo(f([sL, -cL, 0]), [-1, 0, 0], u, g1), f(SHO), S); set(10 + i * 3, turnTo(f([sL, -cL, 0.10]), [-1, 0, 0], v, g1), f(ELB), e); set(11 + i * 3, turnTo(f(HD), [-1, 0, 0], hd, m.palm || g1), f(WRI), wr);
      });
      return M;
    }
    /* the pose is worked out into m, which the caller keeps */
    function into(m) { M = m; return o; }
    /* walking: s metres along a path. A foot stands still from heel to toe while the body passes over it */
    var LEN = 1.06, ST = 0.61;
    function walk(path, s, f) {
      var o = path(s), h = o[2], c = Math.cos(h), n = Math.sin(h), ph = s / LEN, feet = [], sw = [], i, w2 = 6.28319;
      for (i = 0; i < 2; i++) {
        var q = ph + (i ? 0.5 : 0), k = Math.floor(q), t = q - k, side = i ? -1 : 1, base = (k - (i ? 0.5 : 0)) * LEN + ST * 0.5 * LEN - 0.055;
        var A = plant(path, base, side), R; 
        if (t < ST) R = stand(A, t / ST); else { var B = plant(path, base + LEN, side), a = stand(A, 1), b = stand(B, 0), u = (t - ST) / (1 - ST), e = u * u * (3 - 2 * u), l = Math.sin(Math.PI * Math.pow(u, 0.8)); e = mix(e, u, 0.12); R = [mix(a[0], b[0], e), mix(a[1], b[1], u) + l * 0.032 * (1 - 0.4 * u), mix(a[2], b[2], e), a[3] + wrap(b[3] - a[3]) * e, mix(a[4], b[4], ssm(0, 0.72, u)) - Math.sin(u * 3.1416) * 0.10]; }
        feet.push(R); sw.push(t);
      }
      var x = w2 * ph, lat = 0.020 * Math.cos(x - w2 * ST * 0.5), up = 0.918 - 0.006 * Math.cos(2 * x - 0.55), d = o[3] || 0, sg = Math.cos(x);
      return pose({ root: [o[0] + c * lat, up, o[1] - n * lat], turn: h, pel: [-0.085 * sg, 0.045, 0.045 * Math.cos(x - 1.15) - d * 0.05], chest: [0.085 * Math.cos(x + 0.12), 0.060 + 0.012 * Math.cos(2 * x), -0.018 * Math.cos(x - 1.15) - d * 0.05], head: [0.02 * sg + d * 0.22 + (f.look || 0), 0.05, 0], feet: feet,
        arms: [arm(-Math.cos(x + 0.18), f, 0), arm(Math.cos(x + 0.18), f, 1)] });
    }
    function arm(a, f, i) { if (f.hold && i === f.hold - 1) return { up: 0.32 + a * 0.03, out: 0.10, bend: 1.30, in_: 0.42 }; return { up: 0.02 + a * 0.36 * (a > 0 ? 0.8 : 1), out: 0.135, bend: 0.22 + 0.24 * clamp(0.5 + a * 0.6), in_: 0.05 }; }
    function wrap(a) { return a - 6.28319 * Math.round(a / 6.28319); }
    function plant(path, s, side) { var o = path(s), h = o[2]; return [o[0] + Math.cos(h) * side * 0.078, o[1] - Math.sin(h) * side * 0.078, h + side * 0.09]; }
    /* one foot from heel to toe: it lands on the heel, lies flat, and rolls off over the ball. Returns the ankle */
    function stand(a, u) {
      var land = (1 - ssm(0, 0.17, u)) * 0.36, off = -Math.pow(clamp((u - 0.56) / 0.44), 1.7) * 0.80, p = land + off, z0 = p > 0 ? -0.062 : 0.125, dz = ANK[2] - z0, y = ANK[1], c = Math.cos(p), s = Math.sin(p), z = z0 + dz * c - y * s, h = y * c + dz * s;
      return [a[0] + Math.sin(a[2]) * z, h, a[1] + Math.cos(a[2]) * z, a[2], p];
    }
    var still = [[0, 0, 0], [0, 0, 0]];
    /* a closed way round a block, with round corners: [x z x z ...], r */
    function round(pts, r) {
      var seg = [], L = 0, n = pts.length, i;
      for (i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n], c = pts[(i + 2) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], h = Math.atan2(u[0], u[1]), e = Math.hypot(c[0] - b[0], c[1] - b[1]), t = wrap(Math.atan2((c[0] - b[0]) / e, (c[1] - b[1]) / e) - h), q = r * Math.tan(Math.abs(t) / 2);
        seg.push({ s: L, x: a[0] + u[0] * q, z: a[1] + u[1] * q, h: h, l: d - 2 * q, t: 0 }); L += d - 2 * q; seg.push({ s: L, x: b[0] - u[0] * q, z: b[1] - u[1] * q, h: h, l: r * Math.abs(t), t: t }); L += r * Math.abs(t); }
      var f = function (s) { s = ((s % L) + L) % L; for (var i = seg.length - 1; seg[i].s > s; i--); var g = seg[i], k = s - g.s; if (!g.t) return [g.x + Math.sin(g.h) * k, g.z + Math.cos(g.h) * k, g.h, 0]; var a = k / g.l, y = g.t * a, sg = g.t > 0 ? 1 : -1, v = Math.sin(a * 3.1416); return [g.x + sg * r * (Math.cos(g.h) - Math.cos(g.h + y)), g.z + sg * r * (Math.sin(g.h + y) - Math.sin(g.h)), g.h + y, sg * v]; };
      f.L = L; return f;
    }

    var HV = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aB;layout(location=3) in vec4 aM;uniform mat4 uVP;uniform vec4 uB[45],uO,uHn;centroid out vec3 P,N,B;centroid out vec4 W;centroid out float A;
void main(){vec3 p=aP,n0=aN;int a=int(aB.y)*3,b=int(aB.z)*3;float w=aB.w;
  if(uHn.w>1.5){p=p*uHn.y+vec3(${WRI});p.x*=uHn.x;n0.x*=uHn.x;a=b=int(uHn.z)*3;}
  mat3x4 m=mat3x4(mix(uB[a],uB[b],w),mix(uB[a+1],uB[b+1],w),mix(uB[a+2],uB[b+2],w));vec4 q=vec4(p,1.),n=vec4(n0,0.);
  P=(q*m)*uO.w+uO.xyz;N=n*m;B=aP;W=aM;A=aB.x;gl_Position=uVP*vec4(P,1.);}`;
    /* skin, eyes, hair: drawn in the head's own measure, so an edge is as fine as the picture */
    var SKIN = `uniform vec4 uB[45],uHn,uFc,uEy;uniform vec3 uHc;
float eg(vec2 d,float s){return exp(-dot(d,d)/(s*s));}
float lne(float d,float w,float px){return 1.-smoothstep(w,w+max(px,.0003)*1.4,abs(d));}
vec3 tw(vec3 v){return vec3(dot(uB[6].xyz,v),dot(uB[7].xyz,v),dot(uB[8].xyz,v));}
void skin(vec3 n,vec3 V,float px){
  vec3 c=uCl[2],D,S,D2,S2;float x=abs(B.x),y=B.y,z=B.z,a=.42,sp=.20,sd=sign(B.x),fr=smoothstep(.030,.050,z),lum=dot(c,vec3(.33)),s2_=0.,near=smoothstep(.0022,.0004,px),hm=0.;
  vec4 g=nz(B.xy*vec2(5.,4.)+z*3.),g2=nz(vec2(B.x+z*.7,B.y+z*.4)*31.);c*=.93+.14*g.r;vec3 bn=vec3(0);
  float red=(g.g-.5)*.5;
  if(uHn.w<1.5){
    red+=fr*(.62*eg(vec2(x-.044,y-1.604),.019)+.75*eg(vec2(x,y-1.600),.014)+.25*eg(vec2(x,y-1.535),.014))+W.y*.16;
    c*=mix(vec3(1.),vec3(1.20,.80,.72),clamp(red,0.,1.)*.75);
    c*=1.-fr*.20*eg(vec2(x-.030,(y-1.6285)*1.6),.012)*(.6+uFc.x);
    /* years: lines that follow the face */
    float ag=uFc.x*near,w1=(g.b-.5)*.004,L=0.;
    if(ag>0.){L+=smoothstep(.045,.02,x)*fr*(lne(y-1.684-w1+x*x*2.,.0004,.0008)+lne(y-1.6925+w1+x*x*2.5,.0004,.0008)*.8+lne(y-1.701-w1+x*x*3.,.0004,.0008)*.5);
      L+=fr*smoothstep(.012,.018,x)*smoothstep(.040,.034,x)*smoothstep(1.568,1.574,y)*smoothstep(1.603,1.597,y)*lne(x-.0185-(1.600-y)*.42,.0006,.0016)*1.3;
      vec2 e=vec2(x-.050,y-1.640);L+=smoothstep(.0,.004,e.x)*smoothstep(.014,.006,e.x)*(lne(e.y-e.x*.55-.001,.0003,.0006)+lne(e.y+.001,.0003,.0006)+lne(e.y+e.x*.55+.003,.0003,.0006))*.7;}
    c*=1.-.42*min(L,1.)*ag;bn.y+=.25*min(L,1.)*ag;
    /* a beard, shaved or short */
    float bd=smoothstep(1.600,1.586,y+(g.g-.5)*.010)*smoothstep(-.012,.012,z)*smoothstep(1.505,1.520,y)+smoothstep(.0,.004,.026-x)*smoothstep(1.5775,1.5800,y)*smoothstep(1.5905,1.5870,y)*fr;bd*=1.-.8*eg(vec2(x*.55,y-1.5695),.0085);
    float dots=smoothstep(.45,.75,nz(vec2(B.x*60.+z*40.,y*52.)).r);bd=clamp(bd,0.,1.)*uFc.y;c=mix(c,mix(uHc,c,.35)*(.75+.5*dots),bd*(.45+.4*dots*near));sp*=1.-bd*.6;
    if(fr>0.){
      /* lips */
      float u=x/.0240,k=max(1.-u*u,0.),mo=1.5710-.0006*k+.0014*u*u,up=mo+.0068*pow(k,.8)*(1.-.24*eg(vec2(x,0),.0042))*uFc.w,lo=mo-.0088*pow(k,.62)*uFc.w,in_=smoothstep(-.0007-px,.0007+px,min(up-y,y-lo))*step(u,1.)*step(.06,z);
      vec3 lc=c*mix(vec3(1.02,.60,.56),vec3(1.05,.58,.60),smoothstep(.2,.05,lum));lc*=y>mo?.86:1.04;c=mix(c,lc,in_*.85);sp=mix(sp,.17,in_);a=mix(a,.34,in_);bn+=in_*near*vec3(0,(nz(vec2(B.x*70.,y*6.)).r-.5)*.2,0);
      c*=1.-.64*lne(y-mo,.0006*sqrt(k),.0009)*smoothstep(1.06,.72,u)*step(.06,z);
      c*=1.-.80*eg(vec2(x-.0062,(y-1.5932)*1.5),.0030)*step(.07,z)*smoothstep(.35,-.25,n.y+.2);
      /* the brows, hair by hair */
      float t=(x-.0115)/.038,bw=.0036*smoothstep(-.02,.16,t)*smoothstep(1.02,.45,t)+.0006,by=1.6575+.0056*sin(clamp(t,0.,1.)*2.2)-.0030*t,h=smoothstep(1.,.35,abs(y-by)/bw)*step(0.,t)*step(t,1.),st=nz(vec2(x*95.-(y-by)*150.,(y-by)*12.+x*9.)).r*.7+nz(vec2(x*160.-(y-by)*230.,y*9.)).g*.3;
      c=mix(c,uHc*.9,clamp(h*(.35+1.1*smoothstep(.35,.65,st)*near+.45*(1.-near)),0.,1.)*.86);
      /* the eye: an opening with a lid that closes over it, a ball behind it that looks somewhere */
      float ex=(x-.0315)/.0142,q=max(1.-ex*ex,0.),ey=y-1.6380-ex*.0011,ou=.0036*pow(q,.62)*uFc.z*(1.-uEy.z)-.0026*uEy.z*q,ol=-.0034*pow(q,.75)*uFc.z,op=smoothstep(-px*.6,px*.6,min(ou-ey,ey-ol))*step(abs(ex),1.);
      c*=1.-.30*lne(ey-ou-.0040+.001*uEy.z,.0005,.0010)*q*step(abs(ex),1.); /* the fold over it */
      c*=1.-.86*lne(ey-ou-.0003,.00045+.00025*smoothstep(-.5,1.,ex),.0005)*smoothstep(1.04,.92,abs(ex))*step(.05,z);c*=1.-.35*lne(ey-ol+.0002,.0003,.0005)*smoothstep(1.,.8,abs(ex));
      if(op>0.){vec2 r=vec2(x-.0315,ey);vec3 nb=normalize(vec3(r.x*sd,r.y,sqrt(max(.000150-dot(r,r),.00001))));float gx=x-.0315-uEy.x*sd,rr=length(vec2(gx,ey-uEy.y-.0004)),ir=.0058;
        vec3 ic=uEye*(.55+.9*nz(vec2(atan(ey,gx)*1.2,rr*30.)).r)*mix(.55,1.35,smoothstep(.0022,.0050,rr)),w=vec3(.185,.170,.162)*(1.-.35*smoothstep(.45,1.,abs(ex)));w=mix(w,vec3(.25,.10,.08),smoothstep(-.80,-1.,ex));
        vec3 e=mix(ic*smoothstep(ir+px*.5,ir*.80,rr)+.002,w,smoothstep(ir-px*.6-.0002,ir+px*.6+.0002,rr));e*=smoothstep(.0023-px*.5,.0023+px*.5+.0002,rr)*.98+.02;
        vec3 nw=normalize(tw(nb));light(P,normalize(nw+vec3(0,.35,0)),V,.12,D,S);float sh=mix(.38,1.,smoothstep(.0002,.0042,ou-ey));vec3 L=normalize(tw(vec3(-.35,.62,.72)));float hl=smoothstep(.990-px*8.,.9985,dot(reflect(-V,nw),L));
        e=e*D*sh+(D*.30*hl+S*.12)*step(.3,sh);n=normalize(n+bn);vec3 k2=c;light(P,normalize(n+vec3(0,.3,0)),V,a,D2,S2);o=vec4(air(mix(k2*D2*(.3+.7*A),e,op),P),1.);if(op>.98)return;}
    }
    /* hair: strands that start at the line, some sooner than others */
    float fa=uEy.w>.5?atan(B.x,y-1.655)*2.2:atan(B.x,z+.030)*2.6,fl=uEy.w>.5?z*.30:y*.32,s1=nz(vec2(fa*2.3+fl,fl)).r,s2=nz(vec2(fa*9.+fl*3.,fl*1.7)).g;if(y<1.665&&uEy.w>.5&&z<-.115){fa=B.x*22.;s1=nz(vec2(fa,y*1.1)).r;s2=nz(vec2(fa*3.,y*2.)).g;}
    s2_=s2;hm=smoothstep(-.0035,.0045,W.x+(s2-.5)*.016*near+(s1-.5)*.010);
    vec3 hc=uHc*(.60+.45*s1+.65*s2*near);c=mix(c,hc,hm);bn=mix(bn,(vec3(s1,.5,s2)-.5)*vec3(.55,0.,.55),hm);
  }else{
    /* a hand: nails, folds, the redder ends */
    red+=W.z*.45;c*=mix(vec3(1.),vec3(1.16,.80,.74),clamp(red,0.,1.)*.8);float na=smoothstep(.35,.65,W.x);c*=1.-.30*smoothstep(.02,.35,W.x)*(1.-na);c=mix(c,mix(c,vec3(.52,.34,.29),.42)*1.12,na);sp=mix(sp,.16,na);a=mix(a,.42,na);
    float fo=W.y*near;c*=1.-.24*fo*smoothstep(.35,.65,nz(vec2(B.y*42.,B.x*7.)).r)*(1.-na);
  }
  bn+=(g2.xyz-.5)*vec3(.16,.10,.16)*near*(1.-hm);n=normalize(n+tw(bn)*(uHn.w<1.5?1.:.6));
  light(P,normalize(n+vec3(0,.16,0)),V,a,D,S);light(P,normalize(n*.55+V*.45+vec3(0,.35,0)),V,.6,D2,S2);
  D=mix(mix(D,D2,vec3(.58,.40,.34)),D,hm); /* light goes a little way in, the red furthest */
  float ao=mix(.30+.70*clamp(A,0.,1.),.35+.65*A,hm),nv=clamp(dot(n,V),0.,1.);vec3 ac=mix(pow(vec3(ao),vec3(.72,1.,1.08)),vec3(ao),hm);
  vec3 r=c*D*ac*(1.+(1.-hm)*.35*pow(1.-nv,3.))+S*mix(sp,.045+.05*s2_,hm)*ao*(.6+.8*pow(1.-nv,4.));
  if(o.a>.5&&uHn.w<1.5)r=o.rgb;else r=air(r,P);o=vec4(r,1.);}
`;
    /* what a person wears. The scene gives light() and air() */
    var HF = `centroid in vec3 P,N,B;centroid in vec4 W;centroid in float A;uniform vec3 uCl[5];uniform vec4 uWear;uniform vec3 uEye;uniform float uFd;out vec4 o;
` + SKIN + `float ex(float x){return exp(-x*x);}
void main(){if(uFd!=0.){float r=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));if(uFd>0.?r>uFd:r<-uFd)discard;}vec3 n=N/max(length(N),.02),V=normalize(uCam-P),D,Sp;float px=length(fwidth(B))*.6;o=vec4(0.);if(uHn.w>.5){skin(n,V,px);return;}float x=abs(B.x),front=smoothstep(-.01,.01,B.z);vec4 w=smoothstep(.36,.64,W);float sh=clamp(1.-w.x-w.y-w.z-w.w,0.,1.);
  vec3 c=(uCl[0]*w.x+uCl[1]*w.y+uCl[2]*w.z+uCl[3]*w.w+uCl[4]*sh)/max(w.x+w.y+w.z+w.w+sh,.01);float cloth=w.x+w.y,sp=.12,a=.62;
  /* folds in cloth: longer than wide, and most where a limb bends */
  vec4 f=nz(vec2(B.x*1.1+B.z*.8,B.y*2.6)),g=nz(vec2(B.x*3.1-B.z*2.7,B.y*4.2+B.x*3.));f=f*f*(3.-2.*f);g=g*g*(3.-2.*g);n=normalize(n+cloth*((f.xyz-.5)*vec3(.15,.05,.15)+(g.xyz-.5)*vec3(.09,.03,.09))*smoothstep(.03,.004,px));c*=1.-cloth*.05*smoothstep(.75,.15,f.w);
  if(w.x>.0){
    float sm=ex((x-.158)/.0035)*step(1.33,B.y)+ex((B.y-.862)/.004)*step(x,.2)+front*ex(x/.0028)*step(.84,B.y);c*=1.-w.x*.45*min(sm,1.)*smoothstep(.02,.004,px);
    if(uWear.x>0.){float b=step(abs(B.y-.99),.026)+step(abs(B.y-1.13),.026)+step(abs(x-.098),.024)*step(1.13,B.y);float v=smoothstep(.0015,-.0015,x-.21+.042*smoothstep(1.15,1.3,B.y)+.036*smoothstep(1.26,1.38,B.y))*step(B.y,1.464)*step(.905,B.y);c=mix(c,mix(vec3(.50,.60,.045),vec3(.55,.57,.58),min(b,1.)),w.x*v);sp+=v*b*.7;}
    if(uWear.y>0.){float b=front*step(abs(x-(B.y-1.17)*.21),.007)*step(1.17,B.y)*step(B.y,1.45)+front*step(x,.030)*step(abs(B.y-1.13),.042);c=mix(c,B.y<1.172?vec3(.5,.52,.54):vec3(.03,.09,.26),w.x*min(b,1.));}
  }
  if(w.y>0.)c*=1.-w.y*.35*ex((B.z+.004)/.003)*step(B.y,.8)*smoothstep(.02,.004,px); /* the side seam */
  if(w.z>0.){float e=smoothstep(.017,.008,length((vec2(x,B.y)-vec2(.031,1.640))*vec2(.75,1.3)))*step(.05,B.z);c=mix(c,c*.22,w.z*e*.8);c*=1.-w.z*.3*smoothstep(.005,.002,abs(B.y-1.573))*step(x,.024)*step(.05,B.z);c*=1.-w.z*.4*step(B.y,.815)*smoothstep(.12,.0,abs(fract((B.z-.006)/.0185)-.5));a=.5;sp=.22;}
  if(w.w>0.){c=mix(c,vec3(.014,.011,.010),w.w*uWear.w*uHn.y*step(B.y,1.670+B.z*.17)*step(B.z,.07));float s=nz(vec2(B.x*9.+B.z*9.,B.y*1.2)).g;c*=1.-w.w*(1.-uWear.w)*.5*s;if(uHn.y<.5){float q=atan(x,B.z+.01)*.955,e=length(vec2(x,B.z+.01));c*=1.-w.w*.35*smoothstep(.0016,.0005,abs(fract(q+.5)-.5)*1.047*e)*step(e,.0815)*step(1.70,B.y);c*=.93+.14*nz(B.xz*vec2(60.,60.)).r;}a=mix(a,.5,w.w);sp=mix(sp,.09,w.w);}
  if(sh>0.){c=mix(c,vec3(.16,.16,.155),sh*step(B.y,.020));a=mix(a,.35,sh);sp=mix(sp,.35,sh);}
  n.y=mix(n.y,max(n.y,-.1),w.x*smoothstep(.86,.83,B.y)*step(x,.22));vec3 d1,s1;light(P,normalize(n+vec3(0,.12,0)),V,a,D,Sp);light(P,normalize(n+vec3(0,.75,0)),V,a,d1,s1);D=mix(D,d1,.5);
  float hm=w.x*smoothstep(.86,.83,B.y)*step(x,.22),ao=mix(.22+.78*A*A,.62,hm),nv=clamp(dot(n,V),0.,1.);c=c*D*ao*(1.+cloth*.5*pow(max(1.-nv,0.),2.5))+Sp*sp*ao;o=vec4(air(c,P),1.);}`;
    /* standing about: weight on one leg, a slow sway, one hand sometimes up with a phone */
    function idle(x, z, h, t, k) {
      var c = Math.cos(h), n = Math.sin(h), j = Math.sin(t * 0.5 + k * 5), l = 0.03 * (k % 2 ? 1 : -1) + 0.012 * j; function w(a, b) { return [x + c * a + n * b, z + c * b - n * a]; } var r = w(l, 0), a = w(0.11, 0.03), b = w(-0.13, -0.05);
      return pose({ root: [r[0], 0.920, r[1]], turn: h, pel: [0, 0.03, -l], chest: [0.05 * j, 0.05, l * 1.4], head: [0.25 * Math.sin(t * 0.31 + k), k % 3 ? 0.05 : 0.35, 0], feet: [[a[0], 0.085, a[1], h + 0.2, 0], [b[0], 0.085, b[1], h - 0.3, 0]], arms: [{ up: 0.05, out: 0.14, bend: 0.25, in_: 0.05 }, k % 3 ? { up: 0.02, out: 0.13, bend: 0.2, in_: 0.05 } : { up: 0.45, out: 0.1, bend: 1.5, in_: 0.45 }] });
    }
    var o = { idle: idle, V: HV, F: HF, walk: walk, pose: pose, round: round, stand: stand, into: into, mesh: mesh_ };
    /* three bodies. fine for the room, coarse for the street */
    var BODY = [{ n: 0 }, { n: 1, w: 1 }, { n: 2, cap: 1 }], FACE = [
      { jaw: 1.02, wide: 1.0, nose: 1.0, len: 0.002, lip: 0.95, brow: 1.0, cheek: 1.0, chin: 1.05, hair: 0.013, neck: 1.0 },
      { jaw: 0.76, wide: 0.94, nose: 1.02, len: -0.0025, lip: 1.42, brow: 0.35, cheek: 1.12, chin: 0.95, hair: 0.0085, neck: 0.86, tail: 1, hl: [[-90, 1.590], [-55, 1.602], [-30, 1.618], [-14, 1.652], [6, 1.668], [22, 1.674], [34, 1.690], [52, 1.708], [90, 1.720]] },
      { jaw: 1.12, wide: 1.04, nose: 1.16, len: 0.004, lip: 0.72, brow: 1.22, cheek: 0.92, chin: 1.0, hair: 0.006, neck: 1.08 }];
    o.make = function (fine) { var s = [], c = fine ? 0.0155 : 0.034, t = fine ? 'h' : 'c'; if (small && fine) c = 0.019; BODY.forEach(function (b) { s = s.concat(build({ id: t + b.n, part: 1, sym: 1, box: [-0.46, 0.46, -c * 0.6, 1.80, -0.20, 0.24], form: function (x, y, z) { return form(x, y, z, b); }, vert: function (x, y, z) { var m = 0; for (var u = 1; u < 5; u++) if (g[u] < g[m]) m = u; var B = bones(x, y, z, m); return [B[0], B[1], B[2], +(m === 0), +(m === 1), +(m === 2), +(m === 3)]; } }, c)); }); return s; };
    /* what is only needed close by, made when there is time left */
    o.heads = function () { var s = []; BODY.forEach(function (b, i) { s.push(function () { rings(b); });
        s = s.concat(build({ id: 'f' + i, sym: 1, rows: 1, h: 0.0016, ao: 0.03, box: [-0.10, 0.10, 1.424, 1.785, -0.172, 0.128], form: function (x, y, z) { return face(x, y, z, FACE[i]); }, vert: function (x, y, z) { return [1, 2, y > 1.62 ? 1 : ssm(1.47, 1.565, y), hv, ev, 0, 0]; } }, small ? 0.0042 : 0.0031)); }); return s; };
    o.hands = function () { var s = [];
      var ax = HD, zf = norm(add([0, 0, 1], ax, -ax[2])), pn = [-cL, -sL, 0]; ['r', 'g', 't'].forEach(function (k) { var H = grip(k), t = build({ id: 'g' + k, rows: 2, h: 0.0014, ao: 0.022, box: [-0.046, 0.076, -0.05, 0.204, -0.030, 0.076], form: function (x, y, z) { return hand(x, y, z, H); }, vert: function (x, y, z) { return [11, 11, 0].concat(detail([x, y, z], H)); }, turn: [zf, ax, pn] }, small ? 0.0036 : 0.0027); s = s.concat(t); });
      return s; };
    /* one figure: body, size, where, colours. The pose is in M. near: who this is, close enough to have a face */
    o.put = function (M, id, sc, x, y, z, col, wear, f) {
      gl.uniform4fv(loc('uB[0]'), M); v4('uO', [x, y, z, sc]); gl.uniform3fv(loc('uCl[0]'), col); v4('uWear', wear); v4('uHn', [1, 1, 0, 0]); f1('uFd', 0); function go(h, n, a) { gl.bindVertexArray(h.a); gl.drawElements(gl.TRIANGLES, n || h.n, gl.UNSIGNED_SHORT, a || 0); }
      var h = G[id]; if (!f || !(f.k > 0)) return go(h); var i = id.slice(1); go(h, h.n0);
      if (f.k < 1) { f1('uFd', -f.k); go(h, h.n - h.n0, h.n0 * 2); f1('uFd', f.k); } v4('uHn', [1, 0, 0, 0]); go(G['x' + i]);
      v3('uHc', f.hair); v3('uEye', f.eye); v4('uFc', f.fc); v4('uEy', f.gz); v4('uHn', [1, 1, 0, 1]); go(G['f' + i]);
      [[1, 11], [-1, 14]].forEach(function (q, k) { v4('uHn', [q[0], f.hand, q[1], 2]); go(G['g' + f.grip]); }); };
    return o;
  })();

  /* ---------- the city ---------- */
  var City = (function () {
  /* the plan, in metres. Water at z > 0, streets on a grid behind it */
  var PX = 84, PZ = 74, X0 = 42, Z0 = -15, RW = 6.5, WALK = 3.5, WATER = -2.2;
  var REG = [-560, -800, 900]; /* the area with worked out light: left, back, size */
  var MOON = norm([-0.62, 0.6, 0.42]);
  var COMMON = `
uniform mat4 uVP,uSM;uniform vec3 uCam,uMoon;uniform float uT;uniform int uQ;uniform vec3 uReg;uniform vec2 uRes;
uniform sampler2D uN,uAO,uLM,uRef;uniform sampler2DShadow uSh;
uniform vec4 uPL[5];uniform vec3 uPC[5];
const vec3 MOONC=vec3(.40,.53,.86)*.5, SKYC=vec3(.036,.055,.098), HZ=vec3(.0125,.022,.044), GLOW=vec3(.036,.022,.010);
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec4 nz(vec2 p){return texture(uN,p);}
vec2 reg(vec2 p){return (p-uReg.xy)/uReg.z;}
/* how much sky a place sees, from the four heights */
float skyv(vec3 p){vec4 a=texture(uAO,reg(p.xz));float y=p.y;
  return y<9.?mix(a.x,a.y,clamp(y/9.,0.,1.)):y<26.?mix(a.y,a.z,(y-9.)/17.):mix(a.z,a.w,clamp((y-26.)/30.,0.,1.));}
float moonv(vec3 p,vec3 n){vec4 s=uSM*vec4(p+n*.45,1.);vec3 c=s.xyz*.5+.5;
  if(any(greaterThan(abs(s.xy),vec2(.98))))return .55;
  float r=0.;const float e=1./2048.;
  if(uQ>1)return texture(uSh,vec3(c.xy,c.z-.0012));
  float a=6.283*h1(vec3(gl_FragCoord.xy,1.));vec2 k=vec2(cos(a),sin(a))*e*1.8;
  r+=texture(uSh,vec3(c.xy+k,c.z-.0012));r+=texture(uSh,vec3(c.xy-k,c.z-.0012));
  k=vec2(-k.y,k.x)*1.7;r+=texture(uSh,vec3(c.xy+k,c.z-.0012));r+=texture(uSh,vec3(c.xy-k,c.z-.0012));return r*.25;}
vec3 lamps(vec3 p,vec3 n){vec2 q=reg(p.xz+n.xz*2.6);
  float y=max(p.y,0.);vec3 a=texture(uLM,q).rgb,b=textureLod(uLM,q,5.).rgb;
  float up=n.y>.5?1.:.62;
  return a*up/(1.+pow(max(y-3.,0.)/4.5,2.))+b*.42*exp(-y*.042)*(.6-.4*n.y);}
vec3 skyc(vec3 d){float h=max(d.y,0.);
  vec3 c=mix(HZ,vec3(.0016,.002,.0036),1.-exp(-h*8.));
  c+=GLOW*.55*exp(-h*24.)*(.75+.5*nz(vec2(atan(d.x,d.z)*.35,.3)).r);
  float cl=smoothstep(.45,.8,nz(d.xz/(h+.16)*.035+uT*.0004).r*.7+nz(d.xz/(h+.16)*.11).g*.3);
  c+=cl*(GLOW*.2+HZ*.35)*exp(-h*3.5)*smoothstep(0.,.05,h);
  return c;}
vec3 haze(vec3 c,vec3 p){vec3 r=p-uCam;float d=length(r),k=.017,a=uCam.y,b=max(p.y,0.),dy=b-a;
  float o=.0008*d*(abs(dy)>.01?(exp(-k*a)-exp(-k*b))/(k*dy):exp(-k*a))+.00052*max(d-370.,0.);
  float f=1.-exp(-o*1.5);
  vec3 g=HZ*.95+(GLOW*exp(-b*.02)*.6+textureLod(uLM,reg(p.xz),5.5).rgb*.04*exp(-b*.05))*smoothstep(-2.,-70.,p.z);
  return mix(c,g,clamp(f,0.,1.));}
vec3 locals(vec3 p,vec3 n){vec3 s=vec3(0);for(int i=0;i<5;i++){vec3 l=uPL[i].xyz-p;float d=dot(l,l),r=uPL[i].w;
  float w=max(1.-d/(r*r),0.);if(w>0.)s+=uPC[i]*w*w*max(dot(n,l)*inversesqrt(d)*.8+.2,0.)/(1.+d*.02);}return s;}
float ggx(float nh,float a){float q=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*q*q);}
float ln(float x,float w,float f){return 1.-smoothstep(w-f,w+f,abs(x));}
`;
  var LEAF = `
float leaf(vec3 u,float r,sampler2D n){if(u.z>.5)return 1.;vec2 q=u.xy*2.-1.,k=u.xy*.085+vec2(r,u.z)*7.;float a=texture(n,k).g*.8+texture(n,k*2.3).r*.4;return .93-dot(q,q)*.55-a*.98;}`;

  var OBJF = HEAD + COMMON + LEAF + `
in vec3 P,L,N,NL,U;flat in vec3 S,C;flat in float M,R;out vec4 o;
/* a room behind a window: q the place on the glass, d the look direction (z into the room) */
vec3 room(vec2 q,vec3 d,vec2 z,float D,float a,float b,vec3 lamp){
  vec3 t=vec3(((d.x>0.?z.x:0.)-q.x)/d.x,((d.y>0.?z.y:0.)-q.y)/d.y,D/d.z);float m=min(t.x,min(t.y,t.z));
  vec3 p=vec3(q,0.)+d*m,l=vec3(z.x*(.25+.5*a),z.y-.5,D*(.3+.4*b))-p;float g=dot(l,l);vec3 c;
  if(m==t.z){c=mix(vec3(.62,.54,.44),vec3(.5,.53,.56),b);
    float f=h1(vec3(floor(p.x*1.1+a*7.),a*91.,b*37.));c*=p.y<.5+1.5*f?.28+.3*f:1.;}
  else if(m==t.y)c=d.y>0.?vec3(.8):vec3(.26,.19,.14);
  else c=vec3(.58,.52,.45);
  return lamp*c*(.16+2.1/(1.+g*.8));}
/* the tower's own floors behind glass. k: 0 racks, 1 an office at night, 2 racks with the light off. Nothing finer than a
   pixel is drawn: small lamps melt into their average before they can flicker */
vec3 hall(vec2 q,vec3 d,int k,float sd,float px){
  float w=k==1?5.67:4.8,ri=floor(q.x/w),D=k==1?5.5:9.;vec2 z=vec2(w,3.2);q.x-=ri*w;float h=h1(vec3(ri,sd,2.));
  if(k==1){vec3 c=room(q,d,z,D,h,.3,vec3(1.,.60,.27)*(.30+.45*h));
    vec3 a=vec3(q,0.)+d*(2.3/d.z),b=vec3(q,0.)+d*(3.1/d.z);float x=1.4+2.2*h,s=px*1.5+.01;
    c*=1.-.75*(1.-smoothstep(.85,.85+s,abs(b.x-x-.2)))*(1.-smoothstep(1.05,1.05+s,b.y));
    float e=(1.-smoothstep(.36,.36+s,abs(a.x-x)))*(1.-smoothstep(.22,.22+s,abs(a.y-1.12)));c=mix(c,vec3(.10,.19,.36),e*.9);
    c*=1.-.85*(1.-smoothstep(.95,.95+s,abs(a.x-x)))*(1.-smoothstep(.03,.03+s,abs(a.y-.74)));
    return c;}
  vec3 t=vec3(((d.x>0.?z.x:0.)-q.x)/d.x,((d.y>0.?z.y:0.)-q.y)/d.y,D/d.z);float mm=min(t.x,min(t.y,t.z));vec3 p=vec3(q,0.)+d*mm;float on=k==2?.10:1.,f=px*mm*.4+px;
  if(mm==t.y)return d.y>0.?vec3(.75,.88,1.)*(.05+on*(.12+1.1*ln(fract(p.z/2.4)-.5,.10+f*.2,.05+f*.3)*(.10/(.10+f*.2)))):vec3(.05,.08,.13)*on;
  float g=p.x+p.z,far=smoothstep(.06,.24,f);vec2 u=vec2(g*2.6,p.y*4.);vec2 l=fract(u)-.5;float e=h1(vec3(floor(u),ri+sd)),led=mix(step(.90,e)*(1.-smoothstep(.10,.2+f*2.,length(l*vec2(1.,.8)))),.012,far);
  float rk=mix(.55+.75*step(.5,fract(g*.8)),.92,smoothstep(.2,.6,f))*(.8+.5*smoothstep(.0,.5,abs(fract(p.y*1.1)-.5)))*step(p.y,2.5);
  return vec3(.017,.032,.058)*(.35+rk)*(1.+p.y*.3)*(on*.95+.05)+led*mix(vec3(.10,.40,1.),vec3(.5,.8,1.),step(.97,e))*(k==2?.8:1.5)*step(p.y,2.4)*(.7+.3*sin(uT*.8+e*400.));}
void main(){
  int m=int(M+.5);vec3 V=uCam-P;float dist=length(V);V/=dist;vec3 n=normalize(N),al=C,em=vec3(0);
  float ro=.8,f0=.04,gls=0.,occ=1.,av=1.;
  if(m==20){if(!gl_FrontFacing)n=n;
    if(U.z<.5){float lf=leaf(U,R,uN);if(uQ>2){if(lf<0.)discard;}else{av=clamp(lf/max(fwidth(lf),.001)+.5,0.,1.);if(av<.02)discard;}al=mix(C,C*vec3(1.4,1.15,.75),nz(U.xy*.3+R).r*.8)*(.5+.8*clamp(L.y/S.y*1.3-.3,0.,1.))*(.45+3.6*U.z)*(.6+.8*nz(U.xy*.14+R*3.).b);}
    else al=vec3(.07,.055,.045);
    float s=skyv(P),mo=moonv(P,vec3(0,1,0)*.8);vec3 w=lamps(P,vec3(0,1,0));
    float bk=pow(max(dot(-V,uMoon),0.),3.);
    vec3 c=al*(SKYC*s*(.6+.4*n.y)+MOONC*mo*(max(dot(n,uMoon),0.)*.8+.25+bk)+w*(1.1-.35*n.y)+textureLod(uLM,reg(P.xz),2.).rgb*1.1*exp(-P.y*.1)+locals(P,n)*.7);
    o=vec4(haze(c,P),av);return;}
  bool side=abs(NL.y)<.5;
  if(m==9){ /* cars */
    if(U.z>3.5){al=vec3(.012);ro=.6;}
    else if(U.z>2.5){al=vec3(.08,.004,.004);em=vec3(1.,.035,.02)*(R>0.?3.6:.02);}
    else if(U.z>1.5){al=vec3(.3);em=vec3(1.,.9,.74)*(R>0.?9.:.02);}
    else if(U.z>.5){al=vec3(.01);ro=.08;f0=.06;}
    else{ro=.25;f0=.07;}
  }else if(m==7){em=C*R*mix(1.,.75+.25*sin(uT*2.),step(R,1.5)*step(1.4,R));al=vec3(.02);}
  else if(m==6){ /* a fan, looking into its throat */
    vec2 q=L.xz/S.xz*2.;float r=length(q),px=fwidth(r)+.004;
    if(side){float g=sin(atan(L.x,L.z)*24.)*.5+.5;al=C*(.3+.25*g);ro=.8;f0=.05;}
    else{float a=atan(q.y,q.x)+uT*(1.7+R)*(R>.5?1.:-1.);
      float bl=smoothstep(.12,.5,abs(fract((a+r*.9)/6.2832*7.)-.5)*2.);
      float in_=1.-smoothstep(.86-px,.86+px,r);float hub=1.-smoothstep(.2-px,.2+px,r);
      float gr=ln(fract(r*7.)-.5,.06,px*7.)*.35;
      al=mix(C*1.2,mix(vec3(.012),C*1.25,bl*.75),in_);al=mix(al,C*.8,max(hub,gr*in_));
      em=vec3(.5,.72,1.)*.32*in_*(1.-bl)*(1.-hub)*smoothstep(1.,.3,r);occ=mix(1.,.5,in_*(1.-bl));ro=.5;f0=.25;}
  }else if(m==11){ /* grass */
    float g=nz(P.xz*.021).r,k=nz(P.xz*.19).g;al=mix(vec3(.026,.045,.02),vec3(.05,.06,.026),g)*(.45+.6*k+.5*nz(P.xz*.9).r);
    if(side)al=vec3(.12);ro=1.;
  }else if(!side){ /* roofs */
    float g=nz(P.xz*.03+R).r,k=nz(P.xz*.17).b;al=mix(C,vec3(dot(C,vec3(.33))),.55)*(.42+.22*g)*(.85+.25*k);
    vec2 e=S.xz*.5-abs(L.xz);float ed=min(e.x,e.y);
    if((m>0&&m<6)&&NL.y>0.){al*=mix(.45,1.,smoothstep(.2,2.2,ed));float w=smoothstep(.6,.7,g);ro=mix(.9,.25,w);al*=mix(1.,.6,w);}
    if(NL.y<0.)al*=.4;
  }else{
    /* walls: u along the face, v up */
    bool fx=abs(NL.x)>.5;vec2 u=fx?vec2(-sign(NL.x)*L.z,L.y):vec2(sign(NL.z)*L.x,L.y);float fw=fx?S.z:S.x;
    vec3 T=normalize(cross(vec3(0,1,0),n)),d=vec3(dot(-V,T),-V.y,dot(V,n));d.xy+=vec2(1e-4);d.z=max(d.z,.02);
    float px=max(fwidth(u.x),fwidth(u.y))*.6+.002;float seed=floor(R*997.)+(fx?31.:7.)*sign(NL.x+NL.z);
    float st=nz(vec2(u.x*.03+R*9.,u.y*.008)).r;
    if(m>=1&&m<=5){
      float fh=3.4,ww=3.,wx=.68,lo=.85,hi=2.75,rc=.28,lit=.24,D=4.5,tint=.8;vec3 frame=al*.5;
      if(m==1){ww=2.5+1.5*R;wx=.52+.26*fract(R*7.);fh=3.3;al*=.8+.4*st;ro=.9;
        al*=.9+.2*nz(u*.4).b;}
      else if(m==2){fh=3.9;ww=1.6+.9*fract(R*5.);wx=ww*.5-.07;lo=.75;hi=3.82;rc=.1;lit=.15;D=8.;tint=.35;ro=.4;f0=.2;}
      else if(m==3){fh=3.6;ww=1.9;wx=.9;lo=1.05;hi=2.85;rc=.42;lit=.2;D=7.;tint=.45;al*=.75+.5*st;}
      else if(m==4){fh=S.y;ww=4.6;wx=2.05;lo=.35;hi=S.y-1.15;rc=.35;lit=.72;D=6.;tint=.9;}
      if(m==5){
        /* the datacenter: dark metal panels in tall bays, fine fins, louvres, one band of windows, a seam of light */
        float bay=fw/floor(fw/6.+.5),b=fract(u.x/bay+.5),bi=floor(u.x/bay+.5);float fl=6.2,v=u.y/fl,vi=floor(v);float vf=fract(v);
        float pn=h1(vec3(bi,vi,seed));al=C*(.78+.44*pn)*(.82+.36*st);ro=.42;f0=.32;
        float seam=max(ln((b-.5)*bay,.16,px),ln((vf-.5)*fl,.22,px));
        bool louv=fx&&NL.x>0.&&u.y>20.&&u.y<S.y-7.&&abs(u.x)<fw*.5-bay*.98;
        /* which floors have windows, from where to where, and what is behind them */
        vec3 bd=vec3(9,-9,0);
        if(!fx&&NL.z>0.)bd=vi==1.?vec3(-2,1,1):vi==2.?vec3(-1,2,0):vi==4.?vec3(-2.82,2,0):vi==5.?vec3(0,2,2):vi==7.?vec3(-2,2,0):vi==8.?vec3(-2.82,-1,1):bd;
        if(fx&&NL.x>0.)bd=vi==2.?vec3(-1,2,2):vi==4.?vec3(-1.5,1.5,0):vi==6.?vec3(1.56,2.42,1):vi==7.?vec3(-1.5,.5,0):vi==8.?vec3(1.56,2.42,2):bd;
        float wv=smoothstep(.24-px/fl,.24+px/fl,vf)*smoothstep(.76+px/fl,.76-px/fl,vf)*smoothstep(bd.x*bay-px,bd.x*bay+px,u.x)*smoothstep(bd.y*bay+px,bd.y*bay-px,u.x);bool win=wv>.001;
        float fin=sin(u.x*6.2832/1.5);n=normalize(n+T*cos(u.x*6.2832/1.5)*.24*(1.-smoothstep(.15,.4,px)));
        occ=1.-.3*(.5-.5*fin)*(1.-smoothstep(.15,.4,px));
        if(louv&&!win){float s=fract(u.y/.62);n=normalize(N+vec3(0,.6-.9*s,0));float lf=1.-smoothstep(.2,.55,px/.62);al=C*mix(1.,mix(.5,1.25,smoothstep(.15,.9,s)),lf);occ=mix(.75,mix(.45,1.,s),lf);ro=.5;}
        al*=1.-.75*seam;occ*=1.-.6*seam;
        if(win){vec2 q=vec2(u.x,(vf-.24)*fl);float mu=ln(fract(q.x/1.89+(fx?.5:0.))-.5,.034+px*.1,px/1.89)*(.034/(.034+px*.1));int k=int(bd.z);
          vec3 c=hall(q,d,k,vi*3.+(fx?1.:0.),px)*(k==1?.62:.80);float r=1.-smoothstep(.0,.16,q.y)+smoothstep(3.06,3.2,q.y);
          em=c*(1.-mu)*wv*(1.-.5*r);al*=mix(1.,.25+.5*mu,wv);gls=(1.-mu)*.16*wv;occ=mix(occ,1.,wv);n=normalize(mix(n,N,wv));}
        /* the seam: a lit stair behind glass, up the corner that faces the visitor */
        float cu=fx?(NL.x>0.?u.x+fw*.5:99.):(NL.z>0.?fw*.5-u.x:99.);
        if(cu<1.35&&u.y>1.){float sl=fract(u.y/3.1);float pl=smoothstep(.05,.11,sl);float g=(1.-smoothstep(1.1,1.1+px*1.5,cu));
          em=vec3(1.,.55,.11)*g*(pl*(.75+1.15*exp(-sl*2.4))+.1)*(.75+.25*h1(vec3(floor(u.y/3.1),3.,1.)));al*=1.-g;gls=0.;occ=1.;}
        else em+=vec3(1.,.55,.13)*.09*exp(-max(cu-1.35,0.)*.8)*step(1.,u.y);
      }else{
        float nx=max(1.,floor(fw/ww+.5));ww=fw/nx;float nf=max(1.,floor(S.y/fh+.3));fh=S.y/nf;hi=min(hi,fh-.1);wx=min(wx,ww*.5-.05);
        vec2 c=vec2((u.x+fw*.5)/ww,u.y/fh),i=floor(c),q=vec2(fract(c.x)*ww,fract(c.y)*fh);
        vec2 a=vec2(ww*.5-wx,lo),b=vec2(ww*.5+wx,hi);
        vec2 e=smoothstep(a-px,a+px,q)*(1.-smoothstep(b-px,b+px,q));float w=e.x*e.y;
        /* sill, lintel and the stain below */
        if(m==1){float sl=ln(q.y-lo+.12,.1,px)*step(abs(q.x-ww*.5),wx+.15);al=mix(al,al*1.7+.02,sl*.7);
          al*=1.-.22*smoothstep(.8,.0,lo-q.y)*step(abs(q.x-ww*.5),wx)*(1.-sl);}
        if(m==3)al*=1.-.3*ln(q.y,.1,px);
        if(m==4){float sg=step(hi+.15,q.y)*step(.3,q.x)*step(q.x,ww-.3);float hs=h1(vec3(i.x,seed,5.));
          em+=sg*step(.35,hs)*mix(vec3(1.,.62,.25),hs>.8?vec3(.35,.65,1.):vec3(1.,.34,.2),step(.62,hs))*.55*smoothstep(.0,.3,nz(vec2(q.x*.5+hs,.5)).r-.35);}
        if(w>.001){
          vec2 g=q+d.xy/d.z*rc;bool rev=g.x<a.x||g.x>b.x||g.y<a.y||g.y>b.y;
          if(rev){al=mix(al,frame*(g.y>b.y?.25:g.y<a.y?1.3:.6),w);occ=mix(1.,.6,w);}
          else{
            float ri=m==1||m==4?i.x:floor(i.x/3.),r1=h1(vec3(ri,i.y,seed)),r2=h1(vec3(ri,i.y,seed+13.)),r3=h1(vec3(i,seed+29.)),fr=h1(vec3(i.y,seed,3.));
            float p=lit*(m==1?1.:m==4?1.:fr>.8?3.6:.55);float on=step(r1,p);
            vec3 lamp=r2<.62?vec3(1.,.6,.27):r2<.87?vec3(1.,.8,.55):r2<.95?vec3(.62,.82,1.):vec3(.3,.45,1.)*.7;
            if(m!=1&&m!=4)lamp=fr>.5?vec3(.95,.93,.82):vec3(1.,.78,.5);
            lamp*=(m==4?1.5:m==1?1.15:.8)*(.35+1.1*r3*r3+.4*r2);
            /* blinds and curtains */
            float bl=b.y-(b.y-a.y)*(r3<.35?0.:r3*r3*.95);float cur=m==1?step(wx*(.55+.45*r2),abs(g.x-ww*.5)):0.;
            float cov=max(smoothstep(bl-px,bl+px,g.y),cur*.8);
            vec3 rm=vec3(0);
            if(on>0.){float rw=m==1||m==4?ww:ww*3.;vec2 qq=vec2(m==1||m==4?g.x:g.x+(i.x-ri*3.)*ww,g.y);
              rm=uQ>2?lamp*.6:room(qq,d,vec2(rw,fh),D,r2,r3,lamp);
              if(m==4)rm+=lamp*.35*step(.6,h1(vec3(floor(g*2.4),seed+i.x)))*step(g.y,1.7);
              rm=mix(rm,lamp*vec3(.52,.44,.34)*(.55+.12*sin(g.y*40.)*(1.-smoothstep(.02,.08,px))),cov);}
            else rm=vec3(.004,.005,.008)+cov*al*.06;
            float mu=m==1?max(ln(g.x-ww*.5,.045,px),ln(g.y-mix(a.y,b.y,.52),.045,px)*step(.4,fract(R*3.))):m==4?ln(g.x-ww*.5,.05,px):0.;
            em=mix(em,rm*(1.-mu*.85),w);al*=1.-w;gls=w*(1.-mu)*mix(1.,.6,on);ro=mix(ro,.06,w);
            n=normalize(n+gls*(vec3(r3,r1,r2)-.5)*.035);}
        }
      }
    }else if(m==8){float s=fract(L.y/.5);al*=mix(.3,1.2,s);n=normalize(n+vec3(0,.5-s*.8,0));f0=.2;ro=.5;}
    else if(m==10){float s=fract(L.y/.32);al*=.7+.4*s;al*=1.-.5*ln(abs(u.x)-fw*.5,.12,px);}
    else if(m==12){al*=.65+.5*h1(vec3(floor(atan(L.x,L.z)*7.),R,1.));al*=1.-.4*ln(fract(L.y*.9)-.5,.06,px);}
    else{al*=.8+.4*st;f0=.06;ro=.7;}
    /* soot and damp near the ground */
    al*=1.-.35*exp(-P.y*.35)*step(0.,P.y);
  }
  float s=skyv(P+n*1.6)*occ,nl=max(dot(n,uMoon),0.);float mo=nl>0.?moonv(P,normalize(N))*occ:0.;
  vec3 w=lamps(P,n)*occ,li=locals(P,n)*occ;if(m==5)w=mix(vec3(dot(w,vec3(.33))),w,.35)*mix(vec3(.4,.5,.66),vec3(1),exp(-P.y*.12));
  float nv=max(dot(n,V),.03);vec3 H=normalize(V+uMoon);
  float F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-ro*.75);
  vec3 c=al*(SKYC*s*(.62+.38*n.y)+MOONC*nl*mo+w+li);
  vec3 Rf=reflect(-V,n);
  /* what a wall mirrors: sky above, the lit street and its windows below */
  vec3 dn=textureLod(uLM,reg(P.xz+Rf.xz*22.+n.xz*6.),4.).rgb*.34;
  if(m==5)dn=dot(dn,vec3(.4))*vec3(.42,.5,.66);
  if(gls>0.){float k=nz(vec2(dot(P.xz,vec2(Rf.z,-Rf.x))*.012+Rf.y*.2,P.y*.016-Rf.y*.4)).b;dn+=smoothstep(.62,.78,k)*vec3(.5,.33,.16)*.35+SKYC*.25;}
  vec3 ev=mix(dn,skyc(Rf)*2.2+SKYC*.35,smoothstep(-.12,.18,Rf.y))*mix(.45,1.,s);
  c+=ev*max(F,gls*.06)*mix(1.,2.2,gls)+(MOONC*mo*nl*ggx(max(dot(n,H),0.),ro*ro+.02)*F*1.2)+(w+li)*F*.35;
  o=vec4(haze(c+em,P),1.);}`;

  var GNDV = HEAD + `layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec4 uRc;uniform float uY;out vec3 P;
void main(){P=vec3(mix(uRc.x,uRc.z,aP.x+.5),uY,mix(uRc.y,uRc.w,aP.z+.5));gl_Position=uVP*vec4(P,1.);}`;
  var GNDF = HEAD + 'uniform float uW;' + COMMON + `
in vec3 P;out vec4 o;
vec3 mir(vec2 off,float sp,float lod){vec2 q=gl_FragCoord.xy/uRes+off;vec3 c=vec3(0);
  if(uQ>2){return vec3(-1);}
  float j=(h1(vec3(gl_FragCoord.xy,3.))-.5)*.7,t=0.;for(int i=0;i<7;i++){float k=float(i)-3.+j,w=exp(-k*k*.16);t+=w;c+=w*min(textureLod(uRef,q+vec2(0.,k*sp),lod).rgb,vec3(uW>.5?9.:2.2));}return c/t;}
void main(){vec3 V=uCam-P;float dist=length(V);V/=dist;vec3 c;
  if(uW>.5){ /* water: long low swell, then ripples; far ripples only widen the reflection */
    float t=uT*.012;vec2 p=P.xz;float fa=1./(1.+dist*.004);
    vec4 a=nz(p*.011+vec2(t,t*.6)),b=nz(p*.037+vec2(-t*1.7,t)),e=nz(p*vec2(.13,.16)+vec2(t*3.,-t*2.));
    vec2 g=(a.rg-.5)*.05+(b.gb-.5)*.075+(e.rb-.5)*.07*fa;
    vec3 n=normalize(vec3(g.x,1.,g.y));float nv=max(dot(n,V),.02);float F=.02+.98*pow(1.-nv,5.);
    vec3 R=reflect(-V,n);R.y=abs(R.y);
    vec3 r=mir(vec2(g.x*.26,g.y*.62),.019,2.1);if(r.x<0.)r=skyc(R)+textureLod(uLM,reg(vec2(P.x+R.x*30.,-14.)),5.).rgb*.07*exp(-P.z*.03);
    float s=skyv(vec3(P.x,1.,P.z));
    c=vec3(.0022,.0042,.0065)*(.4+s)+r*min(F*2.3,.9);
    vec3 H=normalize(V+uMoon);c+=MOONC*pow(max(dot(n,H),0.),420.)*2.*F;
    c+=textureLod(uLM,reg(vec2(P.x,-5.)),2.).rgb*.004*exp(-P.z*.12);
  }else{
    float dx=abs(mod(P.x-42.+42.,84.)-42.),dz=abs(mod(P.z+15.+37.,74.)-37.);
    if(P.z>-8.)dx=99.;
    vec2 px2=fwidth(P.xz);float px=max(px2.x,px2.y)*.7;float d=min(dx,dz);bool onx=dz<dx;
    float road=1.-smoothstep(6.5-px,6.5+px,d);
    vec4 a=nz(P.xz*.009),b=nz(P.xz*.06),e=nz(P.xz*.43);
    float along=onx?P.x:P.z,ac=onx?dz:dx,ot=onx?dx:dz;
    vec3 al=vec3(.034,.036,.04)*(.72+.45*a.r+.25*b.g)*(.75+.5*e.r);
    /* worn wheel tracks and old repairs */
    al*=1.-.18*ln(abs(ac-3.2)-.8,.3,.25);vec2 pc=floor(P.xz/vec2(7.,5.));if(h1(vec3(pc,2.))>.86)al*=.72;
    float wear=smoothstep(.25,.6,b.r+.25*e.g);float mk=0.;
    if(ot>12.5){mk=ln(ac,.09,px)*step(.42,fract(along/6.));mk=max(mk,ln(ac-6.05,.05,px)*.4);}
    if(ot>7.6&&ot<11.&&ac<6.){mk=smoothstep(.0,.08,.25-abs(fract(ac/1.25)-.5))*.9;}
    if(ot>11.5&&ot<12.1)mk=.8*step(ac,6.);
    al=mix(al,vec3(.3,.3,.28),mk*wear*.75*step(ot,1e3));
    vec3 pv=mix(vec3(.085,.082,.08),vec3(.06,.062,.066),a.g)*(.7+.6*b.b);
    pv*=1.-.3*max(ln(fract(P.x/1.2)-.5,.03,px/1.2),ln(fract(P.z/1.2)-.5,.03,px/1.2))*(1.-smoothstep(.2,.5,px));
    pv*=1.+.7*ln(d-6.65,.16,px);if(d>10.2&&P.z<-22.)pv*=.55+.3*a.b;
    al=mix(pv,al,road);
    float wet=smoothstep(.47,.6,a.b*.62+b.r*.38)*mix(.4,1.,road);
    float s=skyv(P+vec3(0,.4,0)),mo=moonv(P,vec3(0,1,0));vec3 w=lamps(P,vec3(0,1,0)),li=locals(P+vec3(0,.1,0),vec3(0,1,0));
    al*=mix(1.,.55,wet);
    c=al*(SKYC*s+MOONC*uMoon.y*mo+w+li);
    float nv=max(V.y,.03),F=.03+.97*pow(1.-nv,5.);
    vec2 g=(b.rg-.5)*mix(.03,.01,wet);
    vec3 r=mir(vec2(g.x*.5,g.y),mix(.02,.013,wet),mix(3.4,2.4,wet));if(r.x<0.)r=skyc(vec3(-V.x,V.y,-V.z))*s+w*.25;
    c+=r*F*mix(.32,1.5,wet)*mix(.5,1.,road)+w*.02*wet;
  }
  o=vec4(haze(c,P),1.);}`;

  var SKYF = HEAD + COMMON + `in vec2 q;out vec4 o;uniform mat4 uInv;uniform float uFlip;
void main(){vec4 a=uInv*vec4(q*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);d.y*=uFlip;
  vec3 c=skyc(d);vec2 g=vec2(atan(d.x,d.z),d.y)*260.;float h=h1(vec3(floor(g),1.));vec2 f=fract(g)-.5;
  c+=smoothstep(.985,1.,h)*exp(-dot(f,f)*26.)*vec3(.7,.8,1.)*.11*smoothstep(.1,.3,d.y);o=vec4(c,1.);}`;
  /* soft things in the air: steam (kind 0), the light in the haze round a lamp (1), a headlight's pool on the road (2) */
  var SPRV = HEAD + `layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;
uniform mat4 uVP;uniform vec3 uCam,uX,uY2;uniform float uT;out vec2 q;out vec3 P;flat out vec3 C;flat out vec4 K;
void main(){q=vec2(aP.x,aP.z)*2.;vec3 p=i0.xyz;K=vec4(i1.w,i2.w,i1.xy);C=i2.rgb;
  if(i1.w<.5){float a=fract(uT*.045+i2.w);p+=vec3(a*a*16.+a*4.,a*19.,-a*5.);float s=i1.x*(.45+a*2.1);p+=(uX*q.x+uY2*q.y)*s;K.z=a;}
  else if(i1.w<1.5)p+=(uX*q.x+uY2*q.y)*i1.x;
  else{float c=cos(i0.w),s=sin(i0.w);vec2 e=vec2(q.x*i1.x,q.y*i1.y);p+=vec3(c*e.x+s*e.y,0.,c*e.y-s*e.x);}
  P=p;gl_Position=uVP*vec4(p,1.);if(i1.w>.5)gl_Position.z-=.0006*gl_Position.w;}`;
  var SPRF = HEAD + COMMON + `in vec2 q;in vec3 P;flat in vec3 C;flat in vec4 K;out vec4 o;
void main(){float r=dot(q,q);if(r>1.)discard;float e=1.-r;
  if(K.x<.5){float n=nz(q*.09+vec2(K.y*7.,K.y*3.-uT*.012)).r*.65+nz(q*.24+K.y*5.-uT*.02).g*.35;
    float a=smoothstep(.34,.78,n*e+e*.18)*smoothstep(0.,.12,K.z)*pow(1.-K.z,1.6)*.34;
    vec3 c=SKYC*.8+MOONC*.35+vec3(.55,.75,1.)*.55*exp(-K.z*5.)+GLOW*.6;o=vec4(haze(c,P)*a,a);}
  else if(K.x<1.5)o=vec4(C*pow(e,3.)*exp(-length(P-uCam)*.0011),0.);
  else{float f=q.y*.5+.5;float x=q.x/(.3+.7*f);float k=max(1.-x*x,0.)*smoothstep(0.,.18,f)*pow(1.-f,1.4);o=vec4(C*k*k*(.6+.6*nz(P.xz*.06).r),0.);}}`;

  /* made once: heights, sky, lamps */
  var HGTF = HEAD + `in vec3 P;out vec4 o;void main(){o=vec4(P.y,0,0,1);}`;
  var DEPF = HEAD + LEAF + `in vec3 U;flat in float M,R;uniform sampler2D uN;out vec4 o;void main(){if(M>19.5&&U.z<.5&&leaf(U,R,uN)<0.)discard;o=vec4(1);}`;
  var AOF = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uH;uniform vec3 uReg;
void main(){vec4 h=max(vec4(.3,9.,26.,56.),vec4(texture(uH,q).r+.3)),s=vec4(0);
  float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int i=0;i<16;i++){float a=(float(i)+j)*.3927;vec2 d=vec2(cos(a),sin(a))/uReg.z;vec4 m=vec4(0);float r=1.6;
    for(int k=0;k<9;k++){m=max(m,(texture(uH,q+d*r).r-h)/r);r*=1.58;}s+=1./(1.+m*m);}
  o=s/16.;}`;
  var LMV = HEAD + `layout(location=0) in vec3 aP;layout(location=3) in vec4 i0;layout(location=5) in vec4 i2;uniform vec3 uReg;out vec2 w;flat out vec4 A,B;
void main(){A=i0;B=i2;w=i0.xz+aP.xz*2.*i2.w;gl_Position=vec4((w-uReg.xy)/uReg.z*2.-1.,0.,1.);}`;
  var LMF = HEAD + `in vec2 w;flat in vec4 A,B;out vec4 o;uniform sampler2D uH;uniform vec3 uReg;
void main(){vec2 d=w-A.xz;float r=dot(d,d),h=A.y,k=max(1.-r/(B.w*B.w),0.);if(k<=0.)discard;
  float v=0.;for(int i=0;i<14;i++){float t=(float(i)+.5)/14.;vec2 p=mix(w,A.xz,t);v+=step(mix(.2,h,t)+.5,texture(uH,(p-uReg.xy)/uReg.z).r);}
  o=vec4(B.rgb*k*pow(h*h/(h*h+r),1.35)*exp(-v*1.6),1.);}`;
  /* the window the camera flies through: the room behind it is drawn first, by the same camera */
  /* uK how much of the real room shows, uFar 1 far away, 0 at the pane: from far the lit room looks brighter and bluer, as
     the other rows do, and the glass throws back some evening sky, less and less the closer and squarer you look */
  var PORF = HEAD + BASE + `in vec3 P;uniform vec4 uWin;uniform float uK,uFar;out vec4 o;void main(){vec2 u=(P.xy-uWin.xy)/uWin.zw,m=P.xy-uWin.xy;
  vec3 c=textureLod(uRef,gl_FragCoord.xy/uRes,0.).rgb,V=uCam-P;float d=length(V);V/=d;float px=length(fwidth(P.xy))*.7;
  c=c*mix(vec3(1.),vec3(1.7,1.9,2.2),uFar)+vec3(.0145,.0265,.0470)*uFar*(1.05-.35*u.y);
  vec3 R=vec3(-V.x,-V.y,V.z);float k=nz(vec2(P.x*.030+R.x*.35,P.y*.05+R.y*.5)).r*.6+nz(vec2(P.x*.09+R.x*.8,P.y*.12+R.y)).g*.4,g=clamp((d-.5)/7.,0.,1.);
  c=c*mix(1.,.93,g)+(vec3(.022,.034,.060)*(.35+1.1*smoothstep(.35,.7,k))+vec3(.030,.017,.007)*smoothstep(.55,.8,k)*step(R.y,.1))*(.10+.90*pow(1.-V.z,2.))*g;
  float b=abs(fract((P.x+7.)/1.89)-.5)*1.89,e=min(min(m.x,uWin.z-m.x),min(m.y,uWin.w-m.y)),f=max(ln(b,.034+px*.4,.006+px)*min(.034/(.034+px*.4),1.),1.-smoothstep(.05-px,.05+px,e));
  c=mix(c,vec3(.022,.025,.032)*(.8+u.y),f);o=vec4(c,uK*smoothstep(0.,px*1.5,e));}`;
  var PORV = HEAD + `layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec4 uWin;out vec3 P;void main(){P=vec3(uWin.xy+vec2(aP.x+.5,aP.z+.5)*uWin.zw,-33.93);P.y=uWin.y+(.5-aP.z)*uWin.w;gl_Position=uVP*vec4(P,1.);}`;
  /* ---------- the city ---------- */
  function city() {
    var R = rng(20), box = [], cyl = [], cone = [], tree = [], park = [], lamp = [], glow = [], steam = [];
    function B(x, y, z, w, h, d, m, c, s) { box.push(x, y, z, 0, w, h, d, m, c[0], c[1], c[2], s === undefined ? R() : s); }
    function Y(x, y, z, r, h, m, c, s) { cyl.push(x, y, z, 0, r * 2, h, r * 2, m, c[0], c[1], c[2], s === undefined ? R() : s); }
    function T(x, z, h) { tree.push(x, 0.1, z, R() * 6.28, h * (0.95 + R() * 0.25), h, h * (0.95 + R() * 0.25), 20, 0.034 + R() * 0.016, 0.039 + R() * 0.012, 0.019, R()); }
    function light(x, y, z, c, k, r) { lamp.push(x, y, z, 0, 1, 1, 1, 0, c[0] * k, c[1] * k, c[2] * k, r); }
    var WARM = [1, 0.6, 0.26], COOL = [0.62, 0.8, 1], GREY = [0.16, 0.165, 0.175], DARK = [0.05, 0.053, 0.06];
    var BRICK = [[0.2, 0.1, 0.07], [0.24, 0.14, 0.095], [0.16, 0.09, 0.07], [0.27, 0.22, 0.17], [0.3, 0.27, 0.22], [0.2, 0.19, 0.18]], STONE = [0.3, 0.28, 0.25];

    function parapet(x, y, z, w, d, h, c) { var t = 0.35; B(x, y, z + d / 2 - t / 2, w, h, t, 0, c); B(x, y, z - d / 2 + t / 2, w, h, t, 0, c); B(x + w / 2 - t / 2, y, z, t, h, d - 2 * t, 0, c); B(x - w / 2 + t / 2, y, z, t, h, d - 2 * t, 0, c); }
    function plant(x, y, z, w, d, near) { /* what stands on a roof */
      var hx = x + (R() - 0.5) * w * 0.4, hz = z - d * 0.2;
      B(hx, y, hz, 3.4 + R() * 2, 3 + R(), 4, 0, GREY);
      if (!near) return;
      var n = 1 + (R() * 3 | 0);
      for (var i = 0; i < n; i++) { var ax = x + (R() - 0.5) * (w - 5), az = z + (0.1 + R() * 0.3) * (d - 4); B(ax, y + 0.4, az, 2.6, 1.4, 1.8, 8, GREY); Y(ax, y + 1.8, az, 0.75, 0.25, 6, GREY); }
      if (R() < 0.5) B(x + w * 0.2, y + 0.3, z - d * 0.1, w * 0.4, 0.55, 0.6, 0, [0.22, 0.225, 0.23]);
      if (R() < 0.4) B(x - w * 0.3, y, z + d * 0.2, 0.12, 5 + R() * 4, 0.12, 0, DARK);
    }
    function tank(x, y, z) { var r = 1.7 + R() * 0.4; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (k) { B(x + k[0] * r * 0.6, y, z + k[1] * r * 0.6, 0.2, 2.6, 0.2, 0, DARK); });
      B(x, y + 2.4, z, r * 1.7, 0.25, r * 1.7, 0, DARK); Y(x, y + 2.6, z, r, 3.4, 12, [0.15, 0.1, 0.07]); cone.push(x, y + 6, z, 0, r * 2.2, 1.5, r * 2.2, 0, 0.09, 0.085, 0.085, R()); }

    function brick(x, z, w, d, h, near) {
      var c = BRICK[R() * BRICK.length | 0], s = R(), trim = R() < 0.6 ? STONE : c.map(function (k) { return k * 1.35; }), y = 0;
      B(x, 0, z, w, 4.6, d, 4, [0.09, 0.085, 0.08]); B(x, 4.6, z, w + 0.7, 0.5, d + 0.7, 0, trim); y = 5.1;
      var h1 = h > 34 ? h * (0.6 + R() * 0.15) : h;
      B(x, y, z, w, h1 - y, d, 1, c, s); B(x, h1, z, w + 0.9, 0.7, d + 0.9, 0, trim); y = h1 + 0.7;
      if (near && h1 > 18) B(x, 5.1 + (h1 - 5.1) * 0.72, z, w + 0.45, 0.35, d + 0.45, 0, trim);
      if (h1 < h) { var w2 = w * 0.72, d2 = d * 0.72; if (near) parapet(x, y, z, w, d, 0.9, c); B(x, y, z, w2, h - y, d2, 1, c, s); B(x, h, z, w2 + 0.7, 0.6, d2 + 0.7, 0, trim); y = h + 0.6; w = w2; d = d2; }
      if (near) { parapet(x, y, z, w, d, 1.1, c);
        if (R() < 0.45 && h < 40) for (var f = 1; f < (h1 - 8) / 3.3; f++) for (var b = -1; b < 2; b += 2) { B(x + b * w * 0.27, 5.1 + f * 3.3, z + d / 2 + 0.7, 2.8, 0.16, 1.4, 0, GREY); B(x + b * w * 0.27, 5.3 + f * 3.3, z + d / 2 + 1.36, 2.8, 0.85, 0.07, 0, DARK); }
      }
      plant(x, y, z, w, d, near); if (R() < 0.55 && w > 9) tank(x + w * 0.22, y, z + d * 0.05);
    }
    function glass(x, z, w, d, h, near) {
      var c = R() < 0.5 ? [0.05, 0.06, 0.075] : [0.1, 0.1, 0.105], s = R(), p = 6 + R() * 4;
      B(x, 0, z, w, 5, d, 4, [0.12, 0.12, 0.125]); B(x, 5, z, w, p, d, 2, c, s);
      var w2 = w * (0.72 + R() * 0.15), d2 = d * (0.75 + R() * 0.15), y = 5 + p; if (near) parapet(x, y, z, w, d, 1, GREY);
      if (h > 60) { var m = h * 0.7; B(x, y, z, w2, m - y, d2, 2, c, s); B(x, m, z, w2 * 0.8, h - m, d2 * 0.8, 2, c, s); w2 *= 0.8; d2 *= 0.8; } else B(x, y, z, w2, h - y, d2, 2, c, s);
      parapet(x, h, z, w2, d2, 3.4, [0.09, 0.095, 0.105]); plant(x, h, z, w2 * 0.8, d2 * 0.8, near);
      if (h > 70) { B(x, h, z, 0.4, 16, 0.4, 0, DARK); B(x, h + 16, z, 0.6, 0.6, 0.6, 7, [3, 0.12, 0.08], 1.45); }
    }
    function ribbon(x, z, w, d, h, near) {
      var c = R() < 0.5 ? [0.24, 0.235, 0.225] : [0.17, 0.17, 0.175], s = R();
      B(x, 0, z, w - 1.6, 4.5, d - 1.6, 4, [0.1, 0.1, 0.1]); B(x, 4.5, z, w, h - 4.5, d, 3, c, s); B(x - w * 0.5 - 0.6, 0, z - d * 0.15, 3.4, h + 3.5, 5, 0, c);
      if (near) parapet(x, h, z, w, d, 1, c); plant(x, h, z, w, d, near);
    }

    /* the blocks */
    var LX = PX - 2 * (RW + WALK), LZ = PZ - 2 * (RW + WALK), i, k, j;
    for (k = 0; k < 13; k++) for (i = -9; i < 5; i++) {
      var bx = X0 + (i - 0.5) * PX, bz = Z0 - (k + 0.5) * PZ, hero = i === 0 && k === 0;
      if (hero) continue;
      var dist = Math.hypot(bx, bz + 50), near = dist < 330;
      if ((i === 1 && k === 0) || (k > 0 && R() < 0.07)) { /* a park */
        park.push([bx, bz]); B(bx, 0, bz, LX, 0.18, LZ, 11, [0.05, 0.07, 0.03]);
        B(bx, 0.1, bz, 3, 0.12, LZ, 0, [0.16, 0.15, 0.135]); B(bx, 0.1, bz, LX, 0.12, 3, 0, [0.16, 0.15, 0.135]);
        for (j = 0; j < 30; j++) { var tx = (R() - 0.5) * (LX - 6), tz = (R() - 0.5) * (LZ - 6); if (Math.abs(tx) > 3 && Math.abs(tz) > 3) T(bx + tx, bz + tz, 8 + R() * 5); }
        for (j = -2; j < 3; j++) { light(bx + j * 11, 4.2, bz + 2.4, WARM, 1.3, 17); B(bx + j * 11, 0, bz + 2.4, 0.13, 4, 0.13, 0, DARK); B(bx + j * 11, 4, bz + 2.4, 0.42, 0.42, 0.42, 7, WARM, 6); }
        continue;
      }
      /* low behind the datacenter so its outline stays clear; higher to the sides and far away */
      var ang = Math.atan2(-bx - 8, -(bz + 50)) * 57.3; /* 0 = straight back, + = to the left */
      var cone_ = Math.abs(ang - 31) < 17, tall = cone_ ? 17 + k * 0.7 : k > 5 && (ang > 52 || ang < 14) ? 62 : k > 2 ? 40 : 27;
      var nx = LX > 60 && R() < 0.6 ? 3 : 2, nz = 2, x = -LX / 2;
      for (var a = 0; a < nx; a++) {
        var w = a === nx - 1 ? LX / 2 - x : LX / nx * (0.8 + R() * 0.4), z = -LZ / 2;
        for (var b = 0; b < nz; b++) {
          var d = b ? LZ / 2 - z : LZ / nz * (0.8 + R() * 0.4), gap = R() < 0.35 ? 0.4 : 2.4, h = tall * (0.5 + R() * R() * 1.5);
          if (k === 0) h = Math.min(h, i > 0 ? 17 : 34);
          h = Math.max(h, 9);
          var cx = bx + x + w / 2, cz = bz + z + d / 2, ww = w - gap, dd = d - gap, q = R();
          if (h > 46 ? q < 0.75 : q < 0.18) glass(cx, cz, ww, dd, h, near); else if (q > 0.72) ribbon(cx, cz, ww, dd, h, near); else brick(cx, cz, ww, dd, h, near);
          z += d;
        }
        x += w;
      }
    }

    /* street lamps, both kerbs, and trees between them */
    function post(x, z, dx, dz, c, k) {
      B(x, 0, z, 0.17, 8.2, 0.17, 0, DARK); B(x + dx * 1.1, 8.1, z + dz * 1.1, 0.12 + Math.abs(dx) * 2.2, 0.12, 0.12 + Math.abs(dz) * 2.2, 0, DARK);
      B(x + dx * 2.1, 7.98, z + dz * 2.1, 0.35 + Math.abs(dx) * 0.6, 0.12, 0.35 + Math.abs(dz) * 0.6, 7, c, 11);
      light(x + dx * 2.1, 8, z + dz * 2.1, c, k, 25); glow.push(x + dx * 2.1, 7.8, z + dz * 2.1, 0, 3.4, 0, 0, 1, c[0] * 0.09, c[1] * 0.09, c[2] * 0.09, 0);
    }
    for (k = 0; k < 11; k++) for (i = -21; i < 15; i++) {
      var zz = Z0 - k * PZ, xx = i * 28 + 14 + (i % 3 ? 0 : 0); var m = ((xx - X0) % PX + PX) % PX; if (Math.min(m, PX - m) < 9) continue;
      var cool = k === 0 && Math.abs(xx) < 40;
      post(xx, zz + 7.3, 0, -1, cool ? [0.9, 0.86, 0.78] : WARM, 1.5); if (k) post(xx + 9, zz - 7.3, 0, 1, WARM, 1.4);
      if (k < 5 && R() < 0.8) { T(xx - 9, zz - 8.3, 6 + R() * 3); if (k) T(xx + 5, zz + 8.3, 6 + R() * 3); }
    }
    for (i = -8; i < 5; i++) for (k = 0; k < 10; k++) for (j = 0; j < 2; j++) {
      var px = X0 + (i - 0) * PX - PX, pz = Z0 - k * PZ - 22 - j * 28; if (Math.abs(px) > 500) continue;
      post(px - 7.3, pz, 1, 0, WARM, 1.4); if (k < 5 && R() < 0.7 && !(px === X0 && k === 0)) T(px + 8.3, pz + 10, 6 + R() * 3);
    }
    /* the promenade: trees, rail, quay wall, steps */
    for (i = -40; i < 22; i++) { if (i % 2) T(i * 11 + 4, -4.6, 6.5 + R() * 2); }
    for (i = -190; i < 100; i++) B(i * 2.4, 0.1, -0.55, 0.09, 1.05, 0.09, 0, DARK);
    B(-110, 1.12, -0.55, 720, 0.09, 0.12, 0, DARK); B(-110, 0.62, -0.55, 720, 0.05, 0.05, 0, DARK);
    B(-150, -3.4, -0.75, 1400, 3.5, 1.5, 0, [0.13, 0.125, 0.12]);
    for (i = -46; i < 30; i++) B(i * 8, -2.6, 0.12, 0.5, 2.3, 0.35, 0, DARK);

    /* ---------- the datacenter ---------- */
    var K = [0.062, 0.068, 0.08], KL = [0.12, 0.13, 0.145], HX = -7, HZ = -50, HW = 34, HD = 32, HH = 62;
    B(HX, 0, HZ, HW + 0.8, 1.1, HD + 0.8, 0, [0.12, 0.12, 0.125]); B(HX, 1.1, HZ, HW, HH - 1.1, HD, 5, K, 0.37);
    parapet(HX, HH, HZ, HW + 0.5, HD + 0.5, 1.5, K);
    /* louvred screens round the roof plant, cooling towers with fans, pipes, masts */
    B(HX, HH, HZ - HD / 2 + 1.7, HW - 3, 5.2, 0.4, 8, KL); B(HX - HW / 2 + 1.7, HH, HZ, 0.4, 5.2, HD - 3, 8, KL);
    for (i = 0; i < 3; i++) for (j = 0; j < 2; j++) { var fx = HX - 9.6 + i * 9.6, fz = HZ - 6.5 + j * 12.4;
      B(fx, HH + 0.9, fz, 8, 3.4, 8.6, 8, KL); B(fx, HH + 0.1, fz, 7, 0.9, 7.6, 0, DARK); Y(fx, HH + 4.3, fz, 3.55, 1.1, 6, KL, (i + j) % 2 ? 0.8 : 0.25);
      for (k = 0; k < 5; k++) steam.push(fx, HH + 6, fz, 0, 2.6, 0, 0, 0, 1, 1, 1, (k + R() * 0.6 + i * 0.31 + j * 0.17) / 5); }
    B(HX, HH + 1, HZ, HW - 5, 0.5, 0.5, 0, KL); B(HX, HH + 1.7, HZ + 0.8, HW - 5, 0.4, 0.4, 0, KL);
    [[-1, -1, 13], [1, -1, 9]].forEach(function (q) { var mx = HX + q[0] * (HW / 2 - 1.2), mz = HZ + q[1] * (HD / 2 - 1.2); B(mx, HH, mz, 0.28, q[2], 0.28, 0, KL); B(mx, HH + q[2], mz, 0.5, 0.5, 0.5, 7, [4, 0.14, 0.09], 1.45); });
    /* the plant wing beside it: generators, coolers on the roof, the loading bay on the side street */
    var AX = 16, AZ = -54, AW = 11.8, AD = 38, AH = 15;
    B(AX, 0, AZ, AW, AH, AD, 0, [0.085, 0.09, 0.1], 0.5); parapet(AX, AH, AZ, AW + 0.4, AD + 0.4, 1, K);
    for (i = 0; i < 5; i++) { var cz2 = AZ - 14.4 + i * 7.2; B(AX, AH + 0.5, cz2, 8.6, 2.3, 6, 8, KL); Y(AX - 2.1, AH + 2.8, cz2, 1.8, 0.6, 6, KL, R()); Y(AX + 2.1, AH + 2.8, cz2, 1.8, 0.6, 6, KL, R()); }
    for (i = 0; i < 7; i++) B(AX + AW / 2 + 0.12, 8.6, AZ - 15.9 + i * 5.3, 0.3, 4.6, 4.3, 8, KL);
    for (i = 0; i < 4; i++) { var dz = AZ - 6.6 + i * 6.2, open = i === 2;
      B(AX + AW / 2 + 0.1, 1, dz, 0.3, 4.4, 4.2, open ? 7 : 10, open ? [1, 0.93, 0.8] : [0.24, 0.245, 0.25], open ? 1.9 : 0.5);
      B(AX + AW / 2 + 0.5, 0, dz, 1, 1, 4.4, 0, [0.2, 0.17, 0.08]); B(AX + AW / 2 + 0.6, 6.55, dz, 0.35, 0.14, 1.6, 7, [0.85, 0.92, 1], 7); }
    B(AX + AW / 2 + 1.7, 6.7, AZ + 2.7, 3.4, 0.35, 26, 0, KL);
    /* a truck at the dock, one waiting */
    [[27.6, AZ + 5.8 - 6.2 * 2], [28.2, AZ + 12]].forEach(function (q, n) { B(q[0], 1, q[1], 8.4, 3, 2.6, 0, n ? [0.32, 0.32, 0.33] : [0.42, 0.42, 0.43]); B(q[0] + 5.4, 0.6, q[1], 2, 2.7, 2.4, 0, n ? [0.35, 0.24, 0.05] : [0.1, 0.13, 0.2]); B(q[0] + 6.2, 1.9, q[1], 0.5, 1, 2.1, 0, DARK); B(q[0], 0.15, q[1], 7.6, 0.85, 2.1, 0, [0.02, 0.02, 0.02]); });
    /* the front door, small on purpose */
    B(HX + 4, 0, HZ + HD / 2 + 1.6, 9, 0.3, 3.2, 0, GREY); B(HX + 4, 4.1, HZ + HD / 2 + 1.7, 9.6, 0.35, 3.8, 0, KL); B(HX + 4, 0.3, HZ + HD / 2 + 0.1, 7.6, 3.6, 0.3, 7, [1, 0.74, 0.42], 0.95);
    for (i = -3; i < 4; i++) B(HX + 4 + i * 1.27, 0.3, HZ + HD / 2 + 0.3, 0.1, 3.8, 0.15, 0, DARK);
    /* fence along the yard, bollards */
    for (i = 0; i < 20; i++) B(-31 + i * 2.6 - (i > 19 ? 0 : 0), 0, -25.6, 0.22, 0.95, 0.22, 0, [0.2, 0.2, 0.2]);
    light(26, 6.5, AZ + 2, [0.8, 0.9, 1], 2.3, 26); light(27, 6.5, AZ - 9, [0.8, 0.9, 1], 1.6, 22); light(HX + 4, 4, HZ + HD / 2 + 3, [1, 0.74, 0.42], 1.6, 14); light(HX + HW / 2 + 1, 9, HZ + HD / 2 + 3, [1, 0.66, 0.22], 1, 24);

    /* parked cars */
    var parked = [];
    for (k = 0; k < 7; k++) for (i = -60; i < 50; i++) { var qx = i * 6.2, mm = ((qx - X0) % PX + PX) % PX; if (Math.min(mm, PX - mm) < 14 || R() < 0.45) continue; car(parked, qx, Z0 - k * PZ - 5.3, -1.5708, 0); }
    for (i = -4; i < 3; i++) for (k = 0; k < 5; k++) for (j = 0; j < 7; j++) if (R() < 0.5) car(parked, X0 + i * PX + 5.3, Z0 - k * PZ - 16 - j * 6.6, 0, 0);
    function car(l, x, z, r, on) { var p = R(), c = p < 0.22 ? [0.24, 0.245, 0.25] : p < 0.55 ? [0.02, 0.021, 0.024] : p < 0.75 ? [0.12, 0.125, 0.135] : p < 0.86 ? [0.2, 0.025, 0.02] : [0.03, 0.06, 0.14]; var v = R() < 0.18 ? 1.28 : 1;
      l.push(x, 0.02, z, r, v > 1 ? 1.06 : 0.98, v, 0.95 + R() * 0.1, 9, c[0], c[1], c[2], on ? 0.5 + R() * 0.5 : 0); }
    /* moving cars: every street is one green wave. A car needs T seconds a block, streets along x and along z take
       different parts of that time, so no two ever meet on a crossing */
    var drive = [], moving = [];
    function lane(alongX, at, dir, from, blocks, fill) { for (var q = 0; q < blocks; q++) for (var s = 0; s < 3; s++) if (R() < fill) { drive.push([alongX, at, dir, from, blocks, q + (alongX ? 0.02 : 0.52) + s * 0.115]); car(moving, 0, 0, 0, 1); } }
    for (k = 0; k < 7; k++) { lane(1, Z0 - k * PZ + 2.1, 1, X0 - 6 * PX, 10, k ? 0.24 : 0.42); lane(1, Z0 - k * PZ - 2.1, -1, X0 - 6 * PX, 10, k ? 0.24 : 0.42); }
    for (i = -5; i < 3; i++) { lane(0, X0 + i * PX - 2.1, 1, Z0 - 8 * PZ, 8, 0.24); lane(0, X0 + i * PX + 2.1, -1, Z0 - 8 * PZ, 8, 0.24); }
    var o = { box: box, cyl: cyl, cone: cone, tree: tree, lamp: lamp, glow: glow, steam: steam, parked: parked, moving: moving, car: carMesh(), leaf: treeMesh() };
    Object.keys(o).forEach(function (k) { o[k] = new Float32Array(o[k]); }); o.drive = drive; return o;
  }
  /* ---------- once: noise, shadows, sky, lamps ---------- */
  var SM;
  var hts;
  function flat() { gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); return [G.cbox, G.cyl, G.cone]; }
  function bake1() {
    var solid = flat(); /* moon */
    var c = [-20, 0, -110], s = 260, v = look([c[0] + MOON[0] * 400, c[1] + MOON[1] * 400, c[2] + MOON[2] * 400], c);
    SM = mul(new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -1 / 450, 0, 0, 0, -400 / 450, 1]), v);
    T.s = tex(2048, 2048, gl.DEPTH_COMPONENT24, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.s, 0); gl.drawBuffers([gl.NONE]);
    clear(f, 2048, 2048); use(P.dep); m4('uVP', SM); f1('uT', 0); bind(0, T.n); i1('uN', 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); solid.concat(G.tree).forEach(draw); gl.disable(gl.POLYGON_OFFSET_FILL); gl.deleteFramebuffer(f);
  }
  function bake2() { /* heights, from straight above */
    var solid = flat(), h = hts = target(1024, 1024, gl.R16F, true), z = REG[2];
    clear(h.f, 1024, 1024); use(P.hgt); f1('uT', 0);
    m4('uVP', new Float32Array([2 / z, 0, 0, 0, 0, 0, -1 / 200, 0, 0, 2 / z, 0, 0, -2 * REG[0] / z - 1, -2 * REG[1] / z - 1, 0, 1])); solid.forEach(draw);
  }
  function bake3() {
    var h = hts; flat(); gl.disable(gl.DEPTH_TEST); var a = target(512, 512, gl.RGBA8); clear(a.f, 512, 512); use(P.ao); bind(0, h.t); i1('uH', 0); v3('uReg', REG); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); T.a = a.t; gl.deleteFramebuffer(a.f);
  }
  function bake4() {
    var h = hts, f; flat(); gl.disable(gl.DEPTH_TEST); var q = small ? 1024 : 2048; T.l = tex(q, q, gl.RGBA16F, true, 11); f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.l, 0);
    clear(f, q, q); use(P.lm); bind(0, h.t); i1('uH', 0); v3('uReg', REG); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); draw(G.lamp); gl.disable(gl.BLEND);
    bind(0, T.l); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f); drop(h); hts = null;
  }

  /* lights of the datacenter itself: roof, wing roof, dock, door, seam. Place and reach, then colour */
  var PL = new Float32Array([-7, 71, -50, 30, 16, 21, -54, 20, 27, 6, -52, 22, -3, 3.6, -30, 12, 13, 24, -31, 30]);
  var PC = new Float32Array([0.62, 0.82, 1.15, 0.5, 0.68, 0.95, 1.5, 1.6, 1.75, 1.5, 1.05, 0.55, 0.2, 0.11, 0.025]);

  /* the way in, after the look at the building: eye, where it looks, lens shift, opening */
  var WX = -9;
  function camera(p0, t) {
    var p = clamp((p0 - S.city) / (S.near - S.city) * 1.13), high = 1 - step(0.262, 0.345, p0), e = ease(clamp(p)), ph = clamp(p * 1.15), asp = W / H;
    var di = mix(600, tall ? 288 : 322, ease(ph)), el = mix(46, tall ? 12.5 : 11.8, e) / 57.3, az = mix(47, 43, e) / 57.3;
    az += Math.sin(t * 0.07) * 0.006; el += Math.sin(t * 0.05 + 1) * 0.003;
    di += high * high * 1500; el = mix(el, 74 / 57.3, high * high); az += high * 0.5;
    var c = [mix(-6, 1, e), mix(6, 30, e), mix(-58, -48, e)];
    cam = [c[0] + Math.sin(az) * Math.cos(el) * di, c[1] + Math.sin(el) * di, c[2] + Math.cos(az) * Math.cos(el) * di];
    var ty = Math.max(0.215, 0.2 / asp), n = 20, f = 3200;
    /* the lens is shifted, like a view camera: the building stands right of the words, or above them on a phone */
    var sx = tall ? 0.02 : 0.2, sy = tall ? 0.2 : mix(0.04, 0.2, e);
    if (p0 > S.near - 0.012) {
      var a = [cam[0], cam[1], cam[2], c[0], c[1], c[2], sx, sy, ty], E = [WX, 29, -34, WX, 28.95, -60, 0, 0.06, tall ? 0.62 : 0.42];
      /* in polar steps round the window, so the way is one bend; the distance shrinks by the same share each moment */
      var g = clamp((p0 - S.near + 0.012) / (S.open - S.near + 0.012)), dx = a[0] - WX, dy = a[1] - 29, dz = a[2] + 34, d = Math.hypot(dx, dy, dz), A = Math.atan2(dx, dz), B = Math.asin(dy / d);
      var D = Math.exp(mix(Math.log(d), Math.log(0.4), g * g * (1.7 - 0.7 * g))), w = step(0, 0.7, g); A *= 1 - w; B *= 1 - w;
      cam = [WX + Math.sin(A) * Math.cos(B) * D, 29 + Math.sin(B) * D, -34 + Math.cos(A) * Math.cos(B) * D];
      for (var i = 3; i < 6; i++) c[i - 3] = mix(a[i], E[i], step(0, 0.5, g)); sx = mix(sx, 0, w); sy = mix(sy, E[7], w); ty = mix(ty, E[8], step(0.2, 1, g)); n = Math.min(20, Math.max(0.1, D * 0.3));
    }
    return [new Float32Array([1 / (ty * asp), 0, 0, 0, 0, 1 / ty, 0, 0, -sx, -sy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]), look(cam, c)];
  }
  function commons(vp, t, q, w, h) {
    m4('uVP', vp); m4('uSM', SM); v3('uCam', cam); v3('uMoon', MOON); f1('uT', t); i1('uQ', q); v3('uReg', REG); v2('uRes', w, h);
    gl.uniform4fv(loc('uPL[0]'), PL); gl.uniform3fv(loc('uPC[0]'), PC);
    i1('uN', 0); i1('uAO', 1); i1('uLM', 2); i1('uSh', 3); i1('uRef', 4);
  }
  function cars(t) {
    var d = G.moving.d, h = G.pools.d, sp = 9.2;
    G.drive.forEach(function (c, i) {
      var u = c[5] + t / sp; if (c[2] < 0) u = -u; u = ((u % c[4]) + c[4]) % c[4];
      var o = i * 12, a = c[3] + u * (c[0] ? PX : PZ), x = c[0] ? a : c[1], z = c[0] ? c[1] : a, r = c[0] ? c[2] * 1.5708 : c[2] > 0 ? 0 : 3.14159;
      d[o] = x; d[o + 2] = z; d[o + 3] = r; h[o] = x + (c[0] ? c[2] * 9.2 : 0); h[o + 2] = z + (c[0] ? 0 : c[2] * 9.2); h[o + 3] = r;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, G.moving.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.bindBuffer(gl.ARRAY_BUFFER, G.pools.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, h);
  }
  function sky(vp, t, flip, w, h) { use(P.sky); commons(vp, t, 3, w, h); m4('uInv', invert(vp)); f1('uFlip', flip); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function things(vp, t, q, w, h, nt) { use(P.obj); commons(vp, t, q, w, h); gl.enable(gl.CULL_FACE); [G.cbox, G.cyl, G.cone, G.moving, G.parked].forEach(draw); gl.disable(gl.CULL_FACE); if (nt) return; if (q < 3 && main) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(G.tree); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }

  /* people in the street: on the pavement, along the water, in the park, at the dock and the door. Small, so the coarse body will do */
  var WAYS, CROWD = [[0, 0.02], [0, 0.06], [0, 0.115], [0, 0.21], [0, 0.30], [1, 0.16], [1, 0.21], [1, 0.29], [1, 0.62], [1, 0.71], [1, 0.78], [2, 0.1], [2, 0.42], [2, 0.8], [3, 0.1], [3, 0.2], [-1, 26.4, -48.6, 0.9], [-1, 27.4, -47.6, -2.3], [-1, -4.6, -29.8, 1.5], [-1, -3.4, -29.7, -1.6], [-1, 81.5, -50.2, 0.4], [0, 0.01], [0, 0.45], [0, 0.6], [0, 0.88], [1, 0.05], [1, 0.1], [1, 0.36], [1, 0.55], [1, 0.9]],
    COAT = [[0.09, 0.10, 0.13], [0.46, 0.31, 0.18], [0.58, 0.56, 0.52], [0.40, 0.09, 0.07], [0.12, 0.22, 0.38], [0.30, 0.31, 0.27]], SKINS = [[0.42, 0.25, 0.17], [0.15, 0.08, 0.05], [0.30, 0.17, 0.10]];
  var POSES = [], turn = 0;
  function crowd(vp, t, q, w, h, p) {
    if (p > 0.434) return; /* by then nothing but the wall is in the picture */
    turn++; use(P.ped); commons(vp, t, q, w, h);
    CROWD.forEach(function (m, i) { stride(m, i, t, (turn + i) % 3); var k = POSES[i]; People.put(k.M, k.id, k.s, 0, m[0] === 2 || i === 20 ? 0.2 : 0.02, 0, k.c, k.w); });
  }
  /* each pose is kept: a third of them move on in one picture, the next third in the next. skip: not this one's turn */
  function stride(m, i, t, skip) {
    WAYS = WAYS || [[[-33, -24.1], [33, -24.1], [33, -80], [-33, -80]], [[75, -6.8], [-95, -6.8], [-95, -2.3], [75, -2.3]], [[60, -51.3], [108, -51.3], [108, -52.8], [60, -52.8]], [[-117, -24.1], [-51, -24.1], [-51, -80], [-117, -80]]].map(function (r, i) { return People.round(r, i === 2 ? 0.7 : 1.2); });
    var s = 0.93 + (i * 7 % 5) * 0.03, f = 1 / s, W_ = WAYS[m[0]], K = POSES[i];
    if (!K) K = POSES[i] = { M: new Float32Array(180), s: s, id: 'c' + (i === 16 ? 2 : i % 2), c: new Float32Array([].concat(COAT[i % 6], i % 3 ? [0.045, 0.05, 0.075] : [0.10, 0.095, 0.085], SKINS[i % 3], [0.02, 0.014, 0.01], [0.03, 0.03, 0.03])), w: [i === 16 ? 1 : 0, 0, 0, i === 16 ? 1 : 0] }; else if (skip) return;
    People.into(K.M); if (m[0] < 0) People.idle(m[1] * f, m[2] * f, m[3], t, i); else People.walk(function (d) { var a = W_(d * s); return [a[0] * f, a[1] * f, a[2], a[3]]; }, (t * (1.0 + (i % 4) * 0.09) + m[1] * W_.L) * f, m);
  }
  function draw3(p, t, dst, w, h, view) {
    var c = camera(p, t), vp = mul(c[0], c[1]), eye = cam, k = view ? step(S.near - 0.012, 0.426, p) * view.k : 0, wall = p > 0.434, z = ref;
    if (k > 0) { /* only the part of the picture that the window covers is drawn */
      var a = [1, 1, -1, -1], ok = true; [0, 1, 2, 3].forEach(function (i) { var x = o.win[0] + (i & 1) * o.win[2], y = o.win[1] + (i >> 1) * o.win[3], n = vp[3] * x + vp[7] * y - vp[11] * 33.93 + vp[15]; if (n < 0.05) { ok = false; return; }
        var u = (vp[0] * x + vp[4] * y - vp[8] * 33.93 + vp[12]) / n, v = (vp[1] * x + vp[5] * y - vp[9] * 33.93 + vp[13]) / n; a = [Math.min(a[0], u), Math.min(a[1], v), Math.max(a[2], u), Math.max(a[3], v)]; });
      if (!ok) a = [-1, -1, 1, 1]; a = a.map(function (v) { return clamp(v * 0.5 + 0.5); }); if (a[2] > a[0] && a[3] > a[1]) { view.f(c, [WX, 27.35, -35.2], a, step(0.428, 0.444, p)); cam = eye; } else k = 0; }
    if (wall) z = null; else cars(t);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    bind(0, T.n); bind(1, T.a); bind(2, T.l); bind(3, T.s); bind(4, null);
    if (z) { /* the city upside down, as the water sees it */
      var fl = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * WATER, 0, 1]), mv = mul(vp, fl);
      clear(ref.f, ref.w, ref.h); gl.frontFace(gl.CW); things(mv, t, 3, ref.w, ref.h, true); gl.frontFace(gl.CCW); sky(vp, t, -1, ref.w, ref.h);
      ripe(ref);
    }
    clear(dst, w, h);
    things(vp, t, level, w, h, wall); crowd(vp, t, level, w, h, p);
    if (k > 0) { use(P.por); common(vp, t, 3, w, h); v4('uWin', o.win); f1('uK', k); f1('uFar', 1 - step(0.405, 0.446, p)); bind(4, port.t); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); draw(G.quad); gl.disable(gl.BLEND); bind(4, ref ? ref.t : null); }
    if (wall) { sky(vp, t, 1, w, h); return; }
    use(P.gnd); commons(vp, t, ref ? level : 3, w, h);
    f1('uW', 0); f1('uY', 0); v4('uRc', [-1500, -2200, 1200, -0.2]); draw(G.quad);
    f1('uW', 1); f1('uY', WATER); v4('uRc', [-1500, -0.5, 1200, 700]); draw(G.quad);
    sky(vp, t, 1, w, h);
    use(P.spr); commons(vp, t, 3, w, h); v3('uX', [c[1][0], c[1][4], c[1][8]]); v3('uY2', [c[1][1], c[1][5], c[1][9]]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); draw(G.pools); draw(G.glow); draw(G.steam); gl.depthMask(true); gl.disable(gl.BLEND);

  }
  var o = { win: [-22.98, 27.37, 27.3, 3.24], job: city };
  o.make = function () { return { ped: prog(People.V, HEAD + COMMON + `void light(vec3 p,vec3 n,vec3 V,float a,out vec3 D,out vec3 S){D=SKYC*skyv(p+n*.4)*(.62+.38*n.y)+MOONC*max(dot(n,uMoon),0.)*moonv(p,n)+lamps(p,n)+locals(p,n);S=D*.06;}
vec3 air(vec3 c,vec3 p){return haze(c,p);}
` + People.F), obj: prog(OBJV, OBJF), gnd: prog(GNDV, GNDF), sky: prog(FSV, SKYF), spr: prog(SPRV, SPRF), dep: prog(OBJV, DEPF), hgt: prog(OBJV, HGTF), ao: prog(FSV, AOF), lm: prog(LMV, LMF), por: prog(PORV, PORF) }; };
  var c;
  o.steps = [function () { return need('city'); }, function () { c = got.city; G.cbox = batch(box(), c.box); }, function () { G.cyl = batch(cyl(), c.cyl); G.cone = batch(mesh(cylMesh(0)), c.cone); }, function () {
    var m = mesh(c.car); G.parked = batch(m, c.parked); G.moving = batch(m, c.moving, true); G.drive = c.drive;
    var q = quad(), k, pools = [];
    G.quad = batch(q, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); G.lamp = batch(q, c.lamp); G.glow = batch(q, c.glow); G.steam = batch(q, c.steam);
    for (k = 0; k < c.drive.length; k++) pools.push(0, 0.06, 0, 0, 2.6, 7.2, 0, 2, 0.2, 0.175, 0.13, 0); G.pools = batch(q, pools, true);
  }, function () { G.tree = batch(mesh(c.leaf), c.tree); c = got.city = null; }, bake1, bake2, bake3, bake4, function () { return need('c'); }, function () { var n = POSES.length; if (n < CROWD.length) { stride(CROWD[n], n, 40); return 1; } }];
  o.draw = draw3;
  return o;
  })();

  /* ---------- the room: the aisle, the door, the office. Metres; the camera walks towards z minus ---------- */
  var Room = (function () {
    /* room lights: bars over each aisle, light through the door, the desk lamp with its shadow, the monitor */
    var LIT = BASE + `
uniform vec4 uMon,uLamp;uniform vec3 uGlow;uniform float uMz;
const float ZD=-17.08;
/* one bar of light 1.3 m long: the nearest point of it, and how it falls */
vec4 bar(vec3 p,vec3 n,vec3 V,float a,vec3 c){vec3 d=vec3(c.x,c.y,clamp(p.z,c.z-.65,c.z+.65))-p;float r2=dot(d,d);vec3 l=d*inversesqrt(r2);
  float w=max(l.y,0.)/(1.+r2*.9);vec3 H=normalize(l+V);return vec4(max(dot(n,l),0.)*w,0,0,ggx(max(dot(n,H),0.),a)*w*step(0.,dot(n,l)));}
void light(vec3 p,vec3 n,vec3 V,float a,out vec3 D,out vec3 S){D=vec3(0);S=vec3(0);
  if(p.z>ZD){float x=floor(p.x/5.2+.5)*5.2,k=floor(p.z/2.4+.5);vec4 s=vec4(0);for(int i=-1;i<2;i++){float z=(k+float(i))*2.4;if(z>ZD+.5&&z<1.)s+=bar(p,n,V,a,vec3(x,2.98,z));}
    vec3 C=vec3(.74,.88,1.)*2.7;D=C*s.x*s.x*1.25/(.35+s.x);S=C*s.w*.26;
    /* what the bars leave behind: light passed on by floor, doors and ceiling, less in corners */
    float hot=smoothstep(1.,2.2,abs(p.x-x));float ao=(.35+.65*smoothstep(0.,.55,p.y))*(1.-.45*smoothstep(2.3,3.1,p.y))*(1.-.8*hot);
    D+=vec3(.062,.086,.122)*ao*(.8+.3*n.y);
    /* warm light through the open door */
    vec3 q=vec3(.55,1.75,ZD-2.2),l=q-p;float t=(ZD-p.z)/l.z;vec3 m=p+l*t;float r2=dot(l,l),w=smoothstep(-.52,-.34,m.x)*smoothstep(.52,.30,m.x)*smoothstep(2.12,1.9,m.y);
    l*=inversesqrt(r2);D+=vec3(1.,.60,.27)*9.*w*max(dot(n,l),0.)/(1.+r2*.55);S+=vec3(1.,.60,.27)*w*ggx(max(dot(n,normalize(l+V)),0.),a)*.5/(1.+r2*.5);
  }else{
    D+=vec3(.046,.046,.057)*(.65+.35*n.y);
    /* two soft shaded ceiling lamps far back, and the lamp on the desk, which throws shadows */
    for(int i=0;i<2;i++){vec3 l=vec3(i==0?-3.5:2.9,2.25,i==0?-24.6:-19.4)-p;float r2=dot(l,l);l*=inversesqrt(r2);float w=smoothstep(.12,.75,l.y)*.9+.1;w/=(1.+r2*.8);vec3 C=vec3(1.,.63,.32)*(i==0?2.8:2.2);D+=C*w*max(dot(n,l)*.85+.15,0.);S+=C*w*ggx(max(dot(n,normalize(l+V)),0.),a)*.18;}
    vec3 l=uLamp.xyz-p;float r2=dot(l,l);l*=inversesqrt(r2);float w=smoothstep(.40,.86,dot(l,normalize(vec3(-.25,1.,.12))))*uLamp.w/(.10+r2);
    if(w>.001){w*=uQ>1?1.:shade(p,n,.006,.004);D+=vec3(1.,.66,.34)*w*max(dot(n,l),0.);S+=vec3(1.,.66,.34)*w*ggx(max(dot(n,normalize(l+V)),0.),a)*.12;}
    /* the monitor lights what stands before it */
    vec3 c=vec3(clamp(p.x,uMon.x-uMon.z*.4,uMon.x+uMon.z*.4),clamp(p.y,uMon.y-uMon.w*.4,uMon.y+uMon.w*.4),uMz);l=c-p;r2=dot(l,l);l*=inversesqrt(r2);
    w=max(-l.z,0.)/(.06+r2)*.030;D+=uGlow*w*max(dot(n,l)*.9+.1,0.);S+=uGlow*w*ggx(max(dot(n,normalize(l+V)),0.),a)*.25;
  }}
vec3 air(vec3 c,vec3 p){float d=length(p-uCam);if(uCam.z>1.2)d*=clamp((1.2-p.z)/(uCam.z-p.z),0.,1.);return p.z>ZD?mix(c,vec3(.030,.042,.060)*(.7+.12*p.y),1.-exp(-d*.030)):mix(c,vec3(.012,.012,.014),1.-exp(-d*.02));}
`;
    var F = HEAD + LIT + `in vec3 P,L,N,NL,U;flat in vec3 S,C;flat in float M,R;uniform sampler2D uUi,uLab;uniform float uOpen,uText,uDof;out vec4 o;
/* one small lamp on a server, sharp close by and never lost far away */
float dotl(vec2 p,vec2 c,float r,float px){float w=max(r,px*.75);vec2 d=p-c;return smoothstep(w*1.3,w*.6,length(d))*(r*r)/(w*w);}
/* server fronts, seen through whatever stands before them: x -.24 to .24, y in metres */
vec3 servers(vec2 u,float px,float sd,float lit,out float gw){float un=.0889,y=u.y/un,i=floor(y),f=fract(y);vec3 h=vec3(h1(vec3(i,sd*91.,1.)),h1(vec3(i,sd*91.,2.)),h1(vec3(i,sd*91.,3.)));
  float two=step(.62,h1(vec3(floor(y*.5),sd*77.,4.)));if(two>.5){f=fract(y*.5);i=floor(y*.5)+100.;h=vec3(h1(vec3(i,sd*91.,1.)),h1(vec3(i,sd*91.,2.)),h1(vec3(i,sd*91.,3.)));un*=2.;}
  float bl=step(.90,h.x),in_=step(abs(u.x),.222);vec3 c=mix(vec3(.020,.021,.024),vec3(.050,.053,.060),h.y*h.y);
  float e=px/un;c*=.35+.65*smoothstep(0.,.03+e,f)*smoothstep(1.,.97-e,f);c+=.05*smoothstep(.93-e,.96,f)*(1.-smoothstep(.97,.99+e,f));
  /* drives, or an air inlet */
  float kx=h.z<.55?24.:h.z<.8?10.:4.,g=abs(fract(u.x/.44*kx)-.5),dr=smoothstep(.5,.44-px*kx,g)*smoothstep(.12,.18,f)*smoothstep(.88,.82,f)*step(abs(u.x),.19);
  c*=mix(1.,.55+.35*dr,1.-bl);c=mix(vec3(.004),c,in_);gw=0.;
  vec3 a=vec3(0);if(bl<.5){vec2 q=vec2(u.x,f*un);float t=floor(uT*(1.5+h.z*5.)+h.x*50.),bk=step(.36,h1(vec3(i,sd*50.,t))),s=.0036;
    vec3 w=h.y<.70?vec3(.30,.62,1.):h.y<.90?vec3(.55,1.,.72):h.y<.965?vec3(1.,.62,.16):vec3(.95,.96,1.);
    a+=w*dotl(q,vec2(.206,un*.5),s,px)*(h.z>.25?1.:.0)*(.4+h.y);a+=vec3(.35,.66,1.)*bk*.8*dotl(q,vec2(.206,un*.5-.013),s*.8,px);
    float n=floor(q.x/.0365+.5),z=h1(vec3(i,n,sd*33.));if(kx<20.&&abs(n)<6.)a+=mix(vec3(.25,.9,.55),vec3(.35,.62,1.),step(.35,z))*step(.45,z)*(.35+.65*step(.4,h1(vec3(n,i,floor(uT*(2.+z*6.))))))*.55*dotl(q,vec2(n*.0365,un*.86),s*.75,px);}
  gw=1.;return c*lit+a*13.;}
void main(){vec3 n=normalize(N),V=normalize(uCam-P),D,Sp;float a=.45,sp=1.,px=length(fwidth(L.xy))*.7;vec3 c=C,e=vec3(0);int m=int(M+.5);
  vec3 tx=cross(vec3(0,1,0),n);vec3 vl=vec3(dot(V,tx),V.y,max(dot(V,n),.05));
  if(m==1||m==10){/* a rack: its front is a steel door full of holes, or stands open */
    if(NL.z>.5){vec2 u=vec2(L.x,L.y);float lit,dm;light(P-n*.03,n,V,.5,D,Sp);lit=dot(D,vec3(.4))*3.4;
      vec2 b=u-clamp(vl.xy/vl.z*(m==1?.045:.03),-.055,.055);float in_=smoothstep(.262,.255,abs(u.x))*smoothstep(.055,.062,u.y)*smoothstep(S.y-.055,S.y-.062,u.y);
      vec3 s=servers(b,px,R,lit*(m==1?.65:1.),dm)*smoothstep(.255,.245,abs(b.x));
      /* holes in rows, six wide in a hand's breadth; far off they melt into one grey */
      vec2 g=u/vec2(.0110,.0095);g.x+=.5*mod(floor(g.y),2.);vec2 q=fract(g)-.5;float r=length(q*vec2(1.,.9)),w=px/.010,hole=mix(smoothstep(.40+w*.5,.40-w*.5,r),.50,smoothstep(.35,1.1,w));
      light(P,n,V,.34,D,Sp);vec3 st=vec3(.034,.037,.043)*D+Sp*.16*vec3(.8,.9,1.);
      if(m==1){float mid=smoothstep(.012,.008,abs(u.x));hole*=1.-mid;s=mix(st*1.25,s*.9,hole);}
      vec3 fr=vec3(.040,.043,.050)*D+Sp*.22;c=mix(fr,s,in_);
      c*=.55+.45*smoothstep(.296,.288,abs(u.x)); /* the gap between two racks */
      vec2 z=(u-vec2(-.17,S.y-.028))/vec2(.055,.012);c+=vec3(.30,.34,.38)*D*.5*step(max(abs(z.x),abs(z.y)),1.); /* the name plate */
      o=vec4(air(c,P),1.);return;}
    c=vec3(.030,.033,.039);a=.4;sp=.5;if(NL.y>.5)sp=.1;
    /* side panels: two pressed sheets, a row of slots near the top, a catch */
    if(abs(NL.x)>.5){vec2 u=vec2(L.z,L.y);float e=min(min(abs(u.x),.52-abs(u.x)),min(abs(u.y-1.06),min(u.y-.05,2.08-u.y)));c*=.45+.55*smoothstep(.004,.012+px,e);c*=1.+.5*(1.-smoothstep(.0,.012+px,abs(e-.018)));
      float sl=step(abs(u.y-1.84),.09)*step(abs(abs(u.x)-.26),.17);c*=1.-.75*sl*mix(step(.45,fract(u.y/.022)),.5,smoothstep(.004,.012,px));}
  }else if(m==2){a=.28;sp=1.2; /* painted or bare metal */
  }else if(m==3){o=vec4(air(C*(NL.y<-.5?1.:.55),P),1.);return;
  }else if(m==4){/* a bundle of cables, its strands along the longest side */
    float w=S.x>S.z?L.z:L.x;if(S.y>max(S.x,S.z))w=L.x+L.z;float s=abs(fract(w/.0085+R*7.+.25*sin((S.x>S.z?P.x:P.z)*1.7))-.5)*2.,k=smoothstep(.0,1.,1.-smoothstep(.004,.012,px));c*=mix(.75,.4+.9*s*s,k)*(.75+.5*h1(vec3(floor(w/.0085),R*9.,2.)));a=.5;sp=.35;
  }else if(m==7){vec4 g=nz(vec2(P.x*.35,P.z*4.5)),q=nz(vec2(P.x*1.6,P.z*22.));c*=.72+.35*g.r+.22*q.g;a=.36;sp=.40; /* wood */
  }else if(m==8){/* the keyboard: rows of keys */
    vec2 u=vec2(L.x+S.x*.5,L.z+S.z*.5)/.0192;float rw=floor(u.y);u.x+=rw*.33;vec2 f=abs(fract(u)-.5);float k=smoothstep(.45,.40,max(f.x,f.y));if(rw>3.5&&abs(L.x)<.06)k=smoothstep(.45,.4,f.y);if(NL.y>.5){c*=mix(.25,1.,k);n=normalize(n+vec3((fract(u.x)-.5)*.25*k,0,(fract(u.y)-.5)*.25*k));}a=.42;sp=.5;
  }else if(m==9){vec4 q=nz(P.xy*.55+P.zz*.4);c*=.93+.14*q.r;a=.8;sp=.12; /* plaster, cloth */
  }else if(m==11){/* window blinds, with the night city behind them */
    float f=fract(P.y/.05),b1=P.x*.95+40.,fb=fract(b1),h=1.12+.75*mix(h1(vec3(floor(b1),2.,3.)),h1(vec3(floor(b1)+1.,2.,3.)),smoothstep(.93-.2*uDof,1.,fb));
    /* the town, out of focus: a dim sky, dark blocks, soft lights */
    float in_=smoothstep(h+.07,h-.05,P.y);vec3 k=mix(mix(vec3(.034,.036,.052),vec3(.011,.018,.036),clamp((P.y-1.)/1.4,0.,1.)),vec3(.0075,.0100,.0170),in_);
    for(int s=0;s<2;s++){vec2 g=P.xy*(s==0?vec2(6.8,8.1):vec2(12.,14.))+float(s)*7.3;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 j=floor(g)+vec2(a,b);float e=h1(vec3(j,3.));if(e<.85)continue;vec2 v=g-j-.5-vec2(h1(vec3(j,6.))-.5,h1(vec3(j,7.))-.5)*.5;float r=length(v*vec2(1.09,.92))*1.12;
      k+=mix(vec3(1.,.55,.20),vec3(.42,.62,1.),step(.72,h1(vec3(j,5.))))*smoothstep(.90,.52+.14*uDof,r)*(.7+.5*smoothstep(.3,.75,r))*(e-.80)*(s==0?1.7:.6)*mix(.7,1.,uDof)*in_;}}
    /* slats: thin curved strips, bright at the upper edge where the night comes in, with the cords that hold them */
    float w=max(px/.05,uDof*.16),s=smoothstep(.02,.02+w,f)*smoothstep(.60+w,.60,f)*(1.-.22*uDof);light(P,normalize(n+vec3(0,1.1-2.6*f,0)),V,.4,D,Sp);
    vec3 sl=c*D*(.45+.9*smoothstep(.0,.6,f))+Sp*.14+vec3(.020,.030,.055)*smoothstep(.35,.60,f);float cd=abs(fract(P.x/1.12+.3)-.5)*1.12;
    k=mix(k*.92,sl,s);k=mix(k,c*D*.5,smoothstep(.007+px,.004,cd)*.8);o=vec4(air(k,P),1.);
return;
  }else if(m==6&&NL.z>.5){/* the monitor's glass */
    vec2 u=vec2(L.x/S.x+.5,1.-L.y/S.y);vec3 t=(1.-uText)*textureLod(uUi,u,max(log2(px/S.x*float(textureSize(uUi,0).x)*1.4),0.)).rgb;t*=t;
    vec3 bg=vec3(.0030,.0042,.0066)*(1.2-.5*u.y);vec3 q=textureLod(uRef,gl_FragCoord.xy/uRes,0.).rgb;
    vec3 rf=vec3(.35,.23,.12)*.030*smoothstep(.5,.0,length((u-vec2(.93,.1))*vec2(1.,1.6)))*(1.-uOpen);
    c=bg+t*C.r*.42+rf;o=vec4(mix(c,q,uOpen),1.);return;
  }else if(m==12){a=.12;sp=2.; /* glazed */
  }else if(m==13){o=vec4(air(C*(.35+.65*smoothstep(0.,1.,1.-L.y/S.y)),P),1.);return; /* a lit shade */
  }else if(m==16&&NL.z>.5){vec3 t=texture(uLab,vec2(L.x/S.x+.5,1.-L.y/S.y)).rgb;c=t*t*.62;a=.3;sp=.4;
  }else if(m==15){/* the way out: a small green sign */ vec2 u=vec2(L.x/S.x,L.y/S.y-.5)*vec2(2.6,1.);float g=step(max(abs(u.x-.62),abs(u.y)*.62),.22)*(1.-step(length(u-vec2(.52,0.)),.05));float a2=step(abs(u.y),.07)*step(-.85,u.x)*step(u.x,.1)+step(abs(u.y)*1.1,(.28-u.x)*1.)*step(-.02,u.x)*step(u.x,.28);e=NL.z>.5?mix(vec3(.02,.30,.12),vec3(.75,1.,.85),min(g+a2,1.)):vec3(0);c=vec3(.02);
  }else if(m==14){vec2 u=vec2(L.x/S.x+.5,1.-L.y/S.y);if(NL.z>.5){vec3 t;
    if(R<.55){vec2 z=vec2(textureSize(uUi,0));t=textureLod(uUi,u*vec2(1.,min(z.x/z.y*.625,1.)),max(log2(px/S.x*z.x*1.45),uDof*3.4)).rgb;t*=t*.42;}
    else{float g=.62-.34*nz(vec2(u.x*.55+R*9.,.3)).r-.05*nz(vec2(u.x*3.,R)).g,w=.006+px/S.y+uDof*.03,q=step(.06,u.x)*step(u.x,.94)*step(.10,u.y)*step(u.y,.90);t=q*(vec3(.05,.13,.30)*.35*smoothstep(-w,w,u.y-g)*(1.-u.y)+vec3(.16,.42,.90)*smoothstep(w*1.6,w*.3,abs(u.y-g))+vec3(.02,.03,.05)*step(.94,fract(u.y*6.+.4)));}
    e=vec3(.010,.017,.031)+t*.9;}a=.2;c=vec3(.02); 
/* the other screens, asleep or at work */
  }
  light(P,n,V,a,D,Sp);
  float f=.04+.5*pow(1.-max(dot(n,V),0.),5.);
  c=c*D+Sp*sp*(.35+f*3.)+e;o=vec4(air(c,P),1.);}`;
    /* the floor: polished tiles that mirror softly, with vents in the cold aisle; oak in the office */
    var FL = HEAD + LIT + `in vec3 P;uniform vec4 uFt[15];out vec4 o;
/* where people stand: dark and close under a shoe, wide and faint under the body */
float feet(vec2 p){float s=1.;for(int i=0;i<15;i++){vec2 d=p-uFt[i].xy;s*=1.-uFt[i].w*exp(-dot(d,d)/(uFt[i].z*uFt[i].z));}return s;}
void main(){vec3 V=normalize(uCam-P),D,Sp,n=vec3(0,1,0),c;float px=length(fwidth(P.xz))*.7,dist=length(uCam-P);
  if(P.z>-17.05){vec2 u=vec2(P.x+.3,P.z)/.6,i=floor(u),f=abs(fract(u)-.5)*.6;float h=h1(vec3(i,4.)),x=abs(P.x-floor(P.x/5.2+.5)*5.2);
    float seam=smoothstep(.297-px,.2985+px*.2,max(f.x,f.y)),fd=smoothstep(.02,.004,px),mott=nz(P.xz*1.7+h).r*.6+nz(P.xz*9.+h).g*.4;
    n=normalize(vec3((h1(vec3(i,8.))-.5)*.006,1.,(h1(vec3(i,9.))-.5)*.006)+vec3(nz(P.xz*2.3).rg-.5,0.).xzy*.006);
    light(P,n,V,.30,D,Sp);c=vec3(.085,.092,.102)*(.72+.35*mott)*(.94+.12*h)*D;
    float vent=step(x,.3)*step(.5,fract(i.y*.5));vec2 g=abs(fract(P.xz/vec2(.05,.012))-.5);float sl=mix(.38,smoothstep(.36,.28,g.x)*smoothstep(.34,.22,g.y),fd)*vent*step(f.x,.265)*step(f.y,.265);
    float fr=.17+.75*pow(1.-max(V.y,0.),4.2);
    vec3 r=mir(n.xz*.9,.0028+.006*mott,.9+mott*1.3);c+=r*fr*(.62+.5*mott)*(1.-sl);c+=Sp*.42*(1.-sl);
    c*=feet(P.xz);c=mix(c,c*.16,sl);c*=1.-.72*seam*mix(.5,1.,fd);
    c*=mix(.42,1.,smoothstep(.0,.16,.9-x)); /* under the rack's foot */
  }else{float b=floor(P.x/.17),h=h1(vec3(b,floor((P.z+h1(vec3(b,1.,1.))*3.)/1.9),2.));vec4 g=nz(vec2(P.x*3.+h*7.,P.z*.33)),q=nz(vec2(P.x*13.+h*3.,P.z*.9));
    c=vec3(.105,.070,.046)*(.45+.5*h+.35*g.r+.25*q.g);float s=abs(fract(P.x/.17)-.5)*.17;light(P,n,V,.38,D,Sp);c=c*D*(1.-.6*smoothstep(.083-px,.0845,s));
    c*=feet(P.xz);vec3 r=mir(vec2(0),.006,2.4);c+=r*(.035+.5*pow(1.-max(V.y,0.),4.))*.8+Sp*.06;}
  o=vec4(air(c,P),1.);}`;
    var FV = HEAD + `layout(location=0) in vec3 aP;uniform mat4 uVP;out vec3 P;void main(){P=vec3(aP.x*40.,0.,mix(1.4,-27.,.5-aP.z));gl_Position=uVP*vec4(P,1.);}`;
    var DF = HEAD + `out vec4 o;void main(){o=vec4(1);}`;

    var o = { mon: { x: 0.35, y: 1.10, w: 0.72, h: 0.45 }, text: 0, dof: 0 }, LAMP, LM;
    o.make = function () { return { room: prog(OBJV, F), hum: prog(People.V, HEAD + LIT + People.F), rfl: prog(FV, FL), rdep: prog(OBJV, DF) }; };
    var SEAT = { 0: [-2.20, -22.88], 2: [2.80, -22.98] };
    function fill() {
      var L = [], Y = [], X = [], Z = [], r = rng(77), i, j, k, s;
      function A(l, x, y, z, yaw, sx, sy, sz, m, c, seed) { l.push(x, y, z, yaw, sx, sy, sz, m, c[0], c[1], c[2], seed === undefined ? r() : seed); }
      var STEEL = [0.06, 0.064, 0.072], DK = [0.022, 0.024, 0.028], LEG = [0.10, 0.105, 0.115], WALLC = [0.16, 0.17, 0.18], WARM = [0.17, 0.155, 0.14], WOOD = [0.23, 0.135, 0.075];
      /* racks: two rows to an aisle, five aisles; the near ones carry more detail */
      for (j = -2; j < 3; j++) for (s = -1; s < 2; s += 2) for (i = 0; i < 25; i++) {
        var x = j * 5.2 + s * (0.9 + 0.54), z = 0.0 - i * 0.62, near = !j, open = near && (r() < 0.06 || (s > 0 && i === 5) || (s < 0 && i === 19)), hgt = 2.12, sd = r(); if ((!j && s > 0 || j === 1 && s < 0) && (i === 15 || i === 16)) continue; /* a way through */
        A(L, x + s * (open ? 0.03 : 0), 0.0, z, -s * 1.5708, 0.592, hgt, open ? 1.02 : 1.08, open ? 10 : 1, DK, sd);
        if (!near) continue;
        A(L, x - s * 0.55, 0.98, z + 0.262, 0, 0.022, 0.17, 0.018, 2, [0.16, 0.165, 0.175]); /* the handle */
        A(L, x - s * 0.543, 1.045, z + 0.262, 0, 0.012, 0.03, 0.03, 2, [0.05, 0.05, 0.055]);
        if (open) { /* some servers stand out a little, with cables down the side */
          for (k = 0; k < 9; k++) if (r() < 0.6) A(L, x - s * 0.46, 0.2 + k * 0.21, z, 0, 0.05 + r() * 0.07, 0.082, 0.445, 2, [0.035, 0.037, 0.042]);
          for (k = 0; k < 4; k++) A(Y, x - s * (0.52 + r() * 0.03), 0.1, z + 0.235 + r() * 0.03, 0, 0.012, 1.85, 0.012, 2, k % 2 ? [0.04, 0.09, 0.22] : [0.3, 0.2, 0.05]);
        }
        if (r() < 0.7) for (k = 0; k < 5; k++) A(Y, x - s * (0.33 - k * 0.032 - r() * 0.02), hgt - 0.02, z + (r() - 0.5) * 0.3, 0, 0.017, 0.48, 0.017, 2, r() < 0.75 ? [0.018, 0.026, 0.05] : [0.16, 0.10, 0.02]);
      }
      /* trays over the racks: two rails, rungs, and what they carry */
      for (j = -2; j < 3; j++) for (s = -1; s < 2; s += 2) {
        x = j * 5.2 + s * 1.2;
        if (s > 0 && !j) { /* the drawer he pulls: a server on rails, with a grip at each side */
          A(L, -1.08, 1.121, -11.78, 0, 0.47, 0.088, 0.43, 2, [0.10, 0.105, 0.115]); A(L, -0.838, 1.119, -11.78, 0, 0.012, 0.092, 0.470, 2, [0.05, 0.053, 0.06]); [-1, 1].forEach(function (q) { A(Y, -0.80, 1.108, -11.78 + q * 0.205, 0, 0.024, 0.114, 0.024, 2, [0.42, 0.43, 0.45]); [1.110, 1.210].forEach(function (h) { A(L, -0.818, h, -11.78 + q * 0.205, 0, 0.04, 0.010, 0.014, 2, [0.42, 0.43, 0.45]); }); });
          for (k = 0; k < 6; k++) { A(L, -0.831, 1.128, -11.92 + k * 0.047, 0, 0.004, 0.074, 0.040, 2, [0.02, 0.022, 0.026]); A(L, -0.828, 1.190, -11.905 + k * 0.047, 0, 0.003, 0.004, 0.006, 3, k === 3 ? [2.4, 1.5, 0.3] : [0.5, 1.6, 2.2]); }
        }
        if (s > 0 && !j) { /* the cart beside the open rack, with a laptop */
          var cx = -0.62, cz = -12.66; A(L, cx, 0.86, cz, 0, 0.42, 0.022, 0.52, 2, [0.10, 0.105, 0.115]); A(L, cx, 0.24, cz, 0, 0.42, 0.018, 0.52, 2, [0.10, 0.105, 0.115]); for (k = 0; k < 4; k++) { A(Y, cx + (k & 1 ? 0.19 : -0.19), 0.09, cz + (k & 2 ? 0.24 : -0.24), 0, 0.022, 0.80, 0.022, 2, STEEL); A(Y, cx + (k & 1 ? 0.19 : -0.19), 0, cz + (k & 2 ? 0.24 : -0.24), 0, 0.045, 0.085, 0.045, 2, DK); }
          A(L, cx - 0.02, 0.882, cz + 0.03, 1.9, 0.33, 0.014, 0.23, 8, [0.07, 0.072, 0.08]); A(L, cx - 0.14, 0.89, cz - 0.02, 1.9, 0.33, 0.215, 0.010, 2, DK); A(L, cx - 0.133, 0.90, cz - 0.018, 1.9, 0.31, 0.19, 0.003, 14, [1, 1, 1]); A(L, cx + 0.02, 0.258, cz, 0.1, 0.30, 0.09, 0.38, 2, [0.05, 0.053, 0.06]);
        }
        A(L, x - 0.22, 2.5, -8, 0, 0.018, 0.085, 17.6, 2, STEEL); A(L, x + 0.22, 2.5, -8, 0, 0.018, 0.085, 17.6, 2, STEEL);
        if (!j) for (i = 0; i < 58; i++) A(L, x, 2.5, 0.6 - i * 0.3, 0, 0.44, 0.014, 0.022, 2, STEEL);
        for (k = 0; k < (j ? 2 : 6); k++) A(Z, x - 0.17 + k * (j ? 0.2 : 0.066) + r() * 0.01, 2.51 + r() * 0.02, -8, 0, 0.055 + r() * 0.03, 0.05 + r() * 0.03, 17.4, 4, k % 5 === 2 ? [0.26, 0.16, 0.03] : k % 3 ? [0.03, 0.05, 0.10] : [0.07, 0.074, 0.082]);
        if (!j) for (i = 0; i < 7; i++) { A(Y, x - 0.25, 2.5, -0.6 - i * 2.4, 0, 0.012, 0.62, 0.012, 2, STEEL); A(Y, x + 0.25, 2.5, -0.6 - i * 2.4, 0, 0.012, 0.62, 0.012, 2, STEEL); }
        /* a pipe for the cooling water, high up */
        A(Z, x + s * 0.62, 2.72, -8, 0, 0.13, 0.13, 17.6, 2, [0.10, 0.12, 0.15]);
      }
      A(L, 0.785, 1.955, -8.25, 0, 0.19, 0.086, 0.008, 16, [0.05, 0.055, 0.065]); A(L, 0.89, 1.99, -8.262, 0, 0.03, 0.02, 0.02, 2, STEEL); /* the label of one rack, on a small arm */
      /* bars of light */
      for (j = -2; j < 3; j++) for (i = 0; i > -7; i--) { x = j * 5.2; z = i * 2.4; A(L, x, 2.985, z, 0, 0.15, 0.05, 1.34, 2, [0.12, 0.12, 0.13]); A(L, x, 2.975, z, 0, 0.09, 0.012, 1.3, 3, [2.5, 2.95, 3.4]); if (!j) { A(Y, x, 3.03, z - 0.5, 0, 0.008, 0.2, 0.008, 2, STEEL); A(Y, x, 3.03, z + 0.5, 0, 0.008, 0.2, 0.008, 2, STEEL); } }
      A(L, -14.6, 0, -7.9, 0, 0.1, 3.2, 18.2, 9, WALLC); A(L, 16.4, 0, -7.9, 0, 0.1, 3.2, 18.2, 9, WALLC); A(L, 0, 3.2, -7.9, 0, 34, 0.1, 18.2, 0, [0.05, 0.053, 0.06]);
      for (i = 0; i < 8; i++) A(L, 0, 3.08, -1.2 - i * 2.4, 0, 34, 0.12, 0.12, 0, [0.06, 0.063, 0.07]);
      /* the wall at the end, the frame, and the door left ajar */
      [[-8.75, 16.5], [8.75, 16.5]].forEach(function (w) { A(L, w[0], 0, -17.08, 0, w[1], 3.2, 0.16, 9, WALLC); }); A(L, 0, 2.12, -17.08, 0, 1.02, 1.1, 0.16, 9, WALLC);
      A(L, -0.5, 0, -17.06, 0, 0.05, 2.14, 0.24, 2, DK); A(L, 0.5, 0, -17.06, 0, 0.05, 2.14, 0.24, 2, DK); A(L, 0, 2.1, -17.06, 0, 1.05, 0.05, 0.24, 2, DK);
      A(L, -0.47 + Math.cos(1.22) * 0.46, 0.01, -17.14 - Math.sin(1.22) * 0.46, 1.22, 0.93, 2.08, 0.045, 0, [0.10, 0.11, 0.125]);
      A(L, 0, 2.28, -16.985, 0, 0.31, 0.12, 0.03, 15, [0.1, 0.1, 0.1]); /* the way out */
      A(L, 0.78, 1.05, -16.98, 0, 0.09, 0.14, 0.03, 2, [0.05, 0.05, 0.055]); A(L, 0.78, 1.15, -16.962, 0, 0.03, 0.008, 0.01, 3, [0.3, 1.6, 0.7]);

      /* the office */
      A(L, 0, 2.75, -22, 0, 9.4, 0.1, 9.8, 9, [0.13, 0.125, 0.12]); A(L, -4.7, 0, -22, 0, 0.1, 2.8, 9.8, 9, WARM); A(L, 4.7, 0, -22, 0, 0.1, 2.8, 9.8, 9, WARM); A(L, 0, 0, -26.6, 0, 9.4, 2.8, 0.1, 9, WARM);
      A(L, 0, 0.92, -26.5, 0, 7.8, 1.6, 0.03, 11, [0.20, 0.20, 0.205]); A(L, 0, 0.86, -26.46, 0, 7.9, 0.05, 0.16, 2, WALLC); /* the window */
      /* desks: the one, and others behind it */
      function desk(x, z, w, d) { /* a top, four slim legs, a rail, a tray for the cables and one that hangs down */
        A(L, x, 0.708, z, 0, w, 0.028, d, 7, WOOD); [-1, 1].forEach(function (q) { var u = x + q * (w / 2 - 0.07); A(L, u, 0.66, z, 0, 0.04, 0.045, d - 0.1, 2, LEG); A(L, u, 0, z, 0, 0.05, 0.022, d - 0.06, 2, LEG); A(L, u, 0.02, z - d / 2 + 0.09, 0, 0.038, 0.65, 0.038, 2, LEG); A(L, u, 0.02, z + d / 2 - 0.09, 0, 0.038, 0.65, 0.038, 2, LEG); });
        A(L, x, 0.665, z - d / 2 + 0.09, 0, w - 0.2, 0.035, 0.03, 2, LEG); A(L, x, 0.56, z - d / 2 + 0.16, 0, w * 0.6, 0.05, 0.10, 2, DK); A(Y, x + w * 0.22, 0.01, z - d / 2 + 0.15, 0, 0.016, 0.56, 0.016, 2, DK); A(Y, x + w * 0.24, 0.01, z - d / 2 + 0.17, 0, 0.012, 0.56, 0.012, 2, DK); }
      function screen(x, z, w, h, m, c) { A(L, x, 0.86, z - 0.012, 0, w, h, 0.028, 2, DK); A(L, x, 0.866, z + 0.0025, 0, w - 0.014, h - 0.012, 0.002, m, c); A(L, x, 0.737, z - 0.07, 0, 0.05, 0.3, 0.02, 2, STEEL); A(L, x, 0.737, z - 0.05, 0, 0.22, 0.008, 0.16, 2, STEEL); }
      function chair(x, z, a) { /* a bent back of upright strips, a round seat, arms, a column and five feet on castors */
        var c = Math.cos(a), s = Math.sin(a), k, B = [0.040, 0.043, 0.050]; function at(l, lx, y, lz, w, h, d, m, col, yaw) { A(l, x + c * lx + s * lz, y, z + c * lz - s * lx, a + (yaw || 0), w, h, d, m, col); }
        for (k = -4; k < 5; k++) { var g = k * 0.135; at(L, Math.sin(g) * 0.42, 0.60 + k * k * 0.0035, 0.255 - (1 - Math.cos(g)) * 0.55, 0.064, 0.47 - k * k * 0.0075, 0.030, 9, B, -g); }
        at(L, 0, 0.42, 0.275, 0.06, 0.34, 0.018, 2, LEG); at(Y, 0, 0.432, 0.0, 0.50, 0.062, 0.48, 9, B); at(Y, 0, 0.415, 0.0, 0.40, 0.02, 0.38, 2, DK);
        [-1, 1].forEach(function (q) { at(L, q * 0.265, 0.44, 0.06, 0.022, 0.20, 0.045, 2, DK); at(L, q * 0.262, 0.635, 0.02, 0.055, 0.022, 0.25, 9, B); });
        at(Y, 0, 0.09, 0, 0.030, 0.34, 0.030, 2, [0.2, 0.21, 0.22]); at(Y, 0, 0.07, 0, 0.058, 0.20, 0.058, 2, DK);
        for (k = 0; k < 5; k++) { g = k * 1.2566 + 0.3; at(L, Math.sin(g) * 0.145, 0.066, Math.cos(g) * 0.145, 0.040, 0.026, 0.29, 2, LEG, g); at(Y, Math.sin(g) * 0.285, 0, Math.cos(g) * 0.285, 0.052, 0.058, 0.052, 2, DK); } }
      [[-2.3, -23.6, 1], [0.35, -24.4, 0], [2.7, -23.7, 1], [-3.2, -20.3, 0]].forEach(function (d, i) { desk(d[0], d[1], 1.5, 0.75); screen(d[0] - 0.33, d[1] - 0.12, 0.56, 0.35, 14, [1, 1, 1]); if (d[2]) screen(d[0] + 0.33, d[1] - 0.12, 0.56, 0.35, 14, [1, 1, 1]); var t = SEAT[i]; if (t) chair(t[0], t[1], 0); else chair(d[0] + 0.1, d[1] + 0.72, i * 0.7 - 0.6); });
      [[-3.5, -24.6], [2.9, -19.4]].forEach(function (q) { A(Y, q[0], 2.2, q[1], 0, 0.42, 0.24, 0.42, 13, [1.5, 0.86, 0.38]); A(Y, q[0], 2.44, q[1], 0, 0.012, 0.35, 0.012, 2, DK); });
      var mx = o.mon.x, w = o.mon.w, h = o.mon.h, zz = -21.4, D0 = -21.12;
      desk(mx - 0.14, D0, 1.9, 0.86);
      /* the monitor: a dark frame a few millimetres wide, a chin, an arm and a foot */
      A(L, mx, o.mon.y - h / 2 - 0.016, zz - 0.017, 0, w + 0.018, h + 0.026, 0.028, 2, [0.06, 0.062, 0.068]); A(L, mx, o.mon.y - h / 4, zz - 0.045, 0, w * 0.55, h * 0.5, 0.04, 2, DK);
      A(L, mx, o.mon.y - h / 2, zz - 0.001, 0, w, h, 0.002, 6, [1, 1, 1]);
      A(L, mx + 0.0, o.mon.y - h / 2 - 0.0125, zz - 0.0015, 0, 0.012, 0.0022, 0.002, 3, [0.7, 0.9, 1.2]);
      A(L, mx, 0.737, zz - 0.085, 0, 0.065, o.mon.y - 0.75, 0.018, 2, [0.13, 0.135, 0.145]); A(L, mx, 0.737, zz - 0.02, 0, 0.27, 0.007, 0.2, 2, [0.13, 0.135, 0.145]);
      /* what lies on the desk */
      A(L, mx - 0.02, 0.737, zz + 0.33, 0, 0.44, 0.012, 0.135, 8, [0.15, 0.155, 0.17]); A(L, mx + 0.31, 0.737, zz + 0.34, 0.12, 0.062, 0.026, 0.105, 2, [0.05, 0.052, 0.058]);
      A(L, mx + 0.31, 0.7365, zz + 0.33, 0, 0.24, 0.002, 0.2, 9, [0.022, 0.023, 0.027]);
      var bx = mx - 0.56; A(L, bx, 0.737, zz + 0.27, 0.22, 0.16, 0.012, 0.225, 9, [0.05, 0.055, 0.075]); A(L, bx + 0.002, 0.7492, zz + 0.271, 0.22, 0.15, 0.002, 0.215, 9, [0.52, 0.49, 0.43]); A(L, bx + 0.03, 0.752, zz + 0.29, 0.75, 0.008, 0.008, 0.14, 12, [0.42, 0.27, 0.05]);
      var ux = mx + 0.27, uz = zz + 0.10; A(Y, ux, 0.737, uz, 0, 0.078, 0.092, 0.078, 12, [0.50, 0.50, 0.48]); for (i = 0; i < 44; i++) { var u = i / 43 * 3.1416; A(Z, ux + 0.035 + Math.sin(u) * 0.026, 0.779 - Math.cos(u) * 0.026, uz, 0, 0.009, 0.009, 0.012, 12, [0.50, 0.50, 0.48]); } A(Y, ux, 0.8285, uz, 0, 0.068, 0.0012, 0.068, 2, [0.03, 0.015, 0.008]);
      /* the lamp: foot, two arms, a shade */
      var lx = mx + w / 2 + 0.17; LAMP = [lx - 0.03, 1.16, zz + 0.10, 0.50];
      A(Y, lx + 0.06, 0.737, zz - 0.06, 0, 0.15, 0.016, 0.15, 2, DK); A(Y, lx + 0.06, 0.75, zz - 0.06, 0, 0.012, 0.48, 0.012, 2, STEEL); A(L, lx + 0.015, 1.222, zz + 0.02, -0.5, 0.012, 0.012, 0.24, 2, STEEL);
      A(Y, lx - 0.03, 1.165, zz + 0.1, 0, 0.13, 0.075, 0.13, 2, [0.07, 0.07, 0.075]); A(Y, lx - 0.03, 1.158, zz + 0.1, 0, 0.10, 0.006, 0.10, 3, [5, 3.1, 1.5]);
      /* a plant in the corner of the eye */
      return { b: L, y: Y, z: Z };
    }
    var l, tc;
    function lay() {
      G.rb = batch(box(), l.b); G.ry = batch(cyl(), l.y); G.rz = batch(shape('z', function () { var v = cylMesh(1), i, k, a; for (i = 0; i < v.length; i += 9) for (k = 0; k < 6; k += 3) { a = v[i + k + 1]; v[i + k + 1] = v[i + k + 2] + (k ? 0 : 0.5); v[i + k + 2] = k ? -a : 0.5 - a; } return v; }), l.z); l = null;
    }
    function shine() { /* the desk lamp's shadows, once */
      T.rs = depthTex(1024);
      LM = mul(proj(0.95, 1, 0, 0, 0.09, 3), look(LAMP, [LAMP[0] + 0.15, 0, LAMP[2] + 0.01], [0, 0, -1]));
      cast(T.rs, 1024, LM, [G.rb, G.ry]);
    }
    function cast(tx, n, m, list) { var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); clear(f, n, n); use(P.rdep); m4('uVP', m); f1('uT', 0); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.disable(gl.CULL_FACE); list.forEach(draw); gl.disable(gl.POLYGON_OFFSET_FILL); gl.deleteFramebuffer(f); }
    o.steps = [function () { l = fill(); }, lay, shine, function () { return need('h'); }, warm, function () { /* the workstation's window as a picture, for the way to the desk */
      var c = tc = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 768; c.height = 480; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); tasks(x, 0, 0, c.width, c.height, 0, 40);
    }, function () {
      var c = tc; T.u = tex(c.width, c.height, gl.RGBA8, true, 8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    }, function () {
      var c = tc, x = c.getContext('2d'); c.width = 256; c.height = 116; x.fillStyle = '#1b2230'; x.fillRect(0, 0, 256, 116); x.fillStyle = LIGHT; x.fillRect(0, 0, 10, 116); x.textBaseline = 'middle'; txt(x, 'SRV-07', 32, 61, '#f2f3f6', 700, 54);
      T.lb = tex(256, 116, gl.RGBA8, true, 5); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); tc = null;
    }, function () { warm(true); }];
    /* ---- who is here. Two walk round a block of racks, one works at an open rack, two sit at the desks behind ---- */
    var WAY = People.round([[0.46, -9.62], [0.46, -16.1], [2.6, -16.1], [2.6, -9.62]], 0.55), FT = new Float32Array(60);
    var SK = [[0.42, 0.25, 0.17], [0.16, 0.085, 0.05], [0.30, 0.17, 0.105], [0.50, 0.32, 0.235]], WHO = [
      { id: 'h2', s: 1.03, c: [[0.035, 0.05, 0.085], [0.030, 0.032, 0.040], SK[2], [0.03, 0.045, 0.08], [0.03, 0.028, 0.027]], w: [1, 0, 0, 1], walk: 0, hair: [0.20, 0.19, 0.18], eye: [0.10, 0.055, 0.025], fc: [1, 0.85, 0.92, 0.85], hand: 1.03, grip: 'r', st: 0 },
      { id: 'h1', s: 0.955, c: [[0.10, 0.115, 0.135], [0.022, 0.026, 0.040], SK[1], [0.010, 0.008, 0.007], [0.13, 0.13, 0.13]], w: [0, 1, 0, 0], walk: 0.5, eye: [0.045, 0.022, 0.010], fc: [0.05, 0, 1.22, 1.25], hand: 0.90, grip: 'r', st: 1 },
      { id: 'h0', s: 1.0, c: [[0.050, 0.085, 0.13], [0.052, 0.048, 0.042], SK[0], [0.030, 0.018, 0.010], [0.02, 0.02, 0.022]], w: [0, 1, 0, 0], rack: 1, eye: [0.10, 0.16, 0.20], fc: [0.45, 0.5, 1.0, 1.0], hand: 1.0, grip: 'g', st: 0 },
      { id: 'h1', s: 0.97, c: [[0.14, 0.055, 0.05], [0.03, 0.03, 0.036], SK[3], [0.055, 0.028, 0.012], [0.03, 0.03, 0.03]], w: [0, 0, 0, 0], seat: SEAT[2], eye: [0.10, 0.09, 0.03], fc: [0.2, 0, 1.08, 1.1], hand: 0.9, grip: 't', st: 1 },
      { id: 'h0', s: 0.99, c: [[0.075, 0.095, 0.085], [0.04, 0.042, 0.055], SK[1], [0.008, 0.007, 0.007], [0.02, 0.02, 0.02]], w: [0, 0, 0, 0], seat: SEAT[0], eye: [0.05, 0.025, 0.012], fc: [0.3, 0.6, 1.0, 1.0], hand: 1.0, grip: 't', st: 0 }];
    function folk(vp, t, q, w, h) {
      use(P.hum); common(vp, t, q, w, h, LM); v4('uLamp', LAMP); v3('uGlow', [0.42, 0.62, 1]);
      WHO.forEach(function (m, i) { if (!m.seat && cam[2] < -17.2) return; /* the only ones left out are behind the camera */
        if (m.t !== t) { m.t = t; m.M = m.M || new Float32Array(180); People.into(m.M); act(m, t); } var k = i * 12, M = m.M; if (m.seat) { v4('uMon', [m.seat[0] - 0.1, 1.04, 1.2, 0.4]); f1('uMz', m.seat[1] - 0.84); } People.put(M, m.id, m.s, 0, 0, 0, m.cc || (m.cc = [].concat.apply([], m.c)), m.w, q < 3 && fresh(m) && (m.k = clamp((11.5 - Math.hypot(cam[0] - M[3 + 12] * m.s, cam[2] - M[11 + 12] * m.s)) / 2.5) * clamp((performance.now() - m.up) / 600)) > 0 ? near(m, t, i) : null);
        /* what the floor needs to know */
        [[5, 0.104], [8, -0.104]].forEach(function (b, j) { var a = b[0] * 12, y = M[a + 4] * b[1] + M[a + 6] * 0.045 + M[a + 7]; FT.set([(M[a] * b[1] + M[a + 2] * 0.045 + M[a + 3]) * m.s, (M[a + 8] * b[1] + M[a + 10] * 0.045 + M[a + 11]) * m.s, 0.135 + Math.max(y, 0) * 0.7, 0.86 / (1 + Math.max(y, 0) * 9)], k + j * 4); });
        FT.set([(M[1] * 0.94 + M[3]) * m.s, (M[9] * 0.94 + M[11]) * m.s, 0.40, 0.58], k + 8); });
    }
    /* face, hands and collar are there: since when, so they come in softly */
    function fresh(m) { var i = m.id.slice(1), h = G['g' + m.grip]; if (!h || !G['f' + i] || !G['x' + i]) return false; if (m.of !== h) { m.of = h; m.up = performance.now(); } return true; }
    /* a slow blink, and eyes that move a little, not together with the head */
    function near(m, t, i) { var u = (t * 0.21 + i * 0.37) % 1, b = u < 0.035 ? Math.sin(u / 0.035 * 3.1416) : 0, g = Math.floor(t * 0.45 + i * 0.3); m.hair = m.hair || m.c[3]; m.gz = [Math.sin(g * 2.4 + i) * 0.0011, m.walk === undefined ? -0.0012 : Math.sin(g * 1.7) * 0.0004, b, m.st]; return m; }
    function act(m, t) {
      var s = 1 / m.s, i = Math.sin(t * 1.5), j = Math.sin(t * 0.43), k = Math.sin(t * 0.29 + 1);
      if (m.walk !== undefined) return People.walk(function (d) { var a = WAY(d * m.s); return [a[0] * s, a[1] * s, a[2], a[3]]; }, (t * 1.02 + m.walk * WAY.L) * s, m);
      if (m.rack) { /* weight on one leg, both hands at a server, a look down and up again */
        var x = -0.45, z = -11.78, y = 1.165, l = 0.018 * j; /* both hands round the grips of a drawer that is half out */
        return People.pose({ root: [x + 0.005, 0.922, z + 0.03 + l], turn: -1.5708, pel: [0.05, 0.05, -0.05 - l], chest: [0.10 + 0.03 * j, 0.17 + 0.006 * i, 0.03], head: [0.06 + 0.10 * k, 0.40 + 0.05 * j, 0.03], knee: 0.12, feet: [[x + 0.02, 0.085, z + 0.13, -1.5708 + 0.16, 0], [x - 0.10, 0.085, z - 0.11, -1.5708 - 0.30, 0]].map(function (f, n) { return n ? f : f; }),
          arms: [{ to: [-0.80 + 0.088, y, z + 0.205 + 0.026], pole: [0.35, -1, 0.55], hand: [-1, 0, 0], palm: [0, 0, -1] }, { to: [-0.80 + 0.088, y, z - 0.205 - 0.026], pole: [0.35, -1, -0.55], hand: [-1, 0, 0], palm: [0, 0, -1] }] }); }
      var a = m.seat[0] * s, b = m.seat[1] * s, u = Math.sin(t * 2.3) * 0.004, h = 0.755 * s; /* sitting, hands at the keys */
      return People.pose({ root: [a, 0.565, b], turn: 3.14159, pel: [0, -0.10, 0], chest: [0.03 * j, 0.10 + 0.006 * i, 0.01 * k], head: [0.10 * k, 0.12 + 0.02 * j, 0], knee: 0.16, feet: [[a - 0.13, 0.085, b - 0.40, 3.0, 0], [a + 0.12, 0.085, b - 0.30, 3.3, -0.12]],
        arms: [{ to: [a - 0.13, h + 0.045 + u, b - 0.36], pole: [-0.5, -1, 0.4], hand: [0.10, -0.12, -1] }, { to: [a + 0.14, h + 0.045 - u, b - 0.37], pole: [0.5, -1, 0.4], hand: [-0.10, -0.12, -1] }] });
    }
    /* the walk: eye x y z, look x y z, lens shift x y, opening */
    function walk(p) {
      var m = o.mon, asp = W / H, ty = tall ? 0.62 : 0.42, tz = tall ? 0.5 : 0.36, end = m.w / (2 * mix(0.59, 0.575, clamp((1.8 - asp) / 0.5)) * asp * 0.36), z = -21.4 + end, sx = asp > 1.5 ? 0.2 : 0.16;
      /* a small screen: first the whole monitor, then close to its left half (the alert, the task), then across to the
         scan. AT is the free part of the page, above or beside the words. The writing gets at least 12 px high */
      function at(p, wd, u, v, near) { var D = m.w * W / (wd * 2 * tz * asp) * (near || 1), x = m.x + (u - 0.5) * m.w, y = m.y + (0.5 - v) * m.h; near = near ? near - 0.4 : 1; return [p, x, y, -21.4 + D, x, y, -28, ((AT[0] + AT[2]) / W - 1) * near, (1 - (AT[1] + AT[3]) / H) * near, tz]; }
      var desk; if (zo) { var rw = AT[2] - AT[0], rh = AT[3] - AT[1], w1 = Math.min(rw * 0.92, rh * 1.5), w2 = Math.max(w1, 780), hw = Math.min(0.5, rw / 2 / w2), hv = Math.min(0.5, rh / 2 / (w2 * m.h / m.w)), v2 = Math.min(Math.max(hv, 0.885 - hv), 1 - hv); if (hv < 0.45) hv = Math.min(hv + 0.052, v2); /* start at the line for alerts */
        desk = [at(S.desk, w1, 0.5, 0.5), at(0.649, w1, 0.5, 0.5), at(0.668, w2, hw, hv), at(0.695, w2, hw, hv), at(0.715, w2, 1 - hw, v2), at(0.753, w2, 1 - hw, v2), at(S.into, w2, 1 - hw, v2, 0.5), [S.implant, m.x + (0.5 - hw) * m.w, m.y + (0.5 - v2) * m.h, -21.37, m.x + (0.5 - hw) * m.w, m.y + (0.5 - v2) * m.h, -28, 0, 0, tz]];
      } else desk = [[S.desk + 0.012, m.x, m.y, z + 0.10, m.x, m.y, -28, sx, 0.21, tz], [S.into - 0.03, m.x, m.y, z, m.x, m.y, -28, sx, 0.21, tz], [S.into, m.x, m.y, -21.4 + end * 0.62, m.x, m.y, -28, 0.12, 0.1, tz], [S.implant, m.x, m.y, -21.37, m.x, m.y, -28, 0, 0, tz]];
      return flow([[S.open, 0, 1.65, 1.6, 0, 1.6, -24.8, 0, 0.06, ty], /* exactly where the city's camera ends */ [S.aisle - 0.012, 0.02, 1.58, -0.6, 0.0, 1.52, -24, 0.05, 0.05, ty], [0.545, -0.12, 1.55, -8.5, 0.0, 1.45, -24, 0.08, 0.05, ty], [S.door, 0.08, 1.52, -15.6, 0.05, 1.35, -26, 0.03, 0.06, ty], [0.612, 0.14, 1.42, -18.2, m.x, 1.12, -27, 0.02, 0.08, mix(ty, tz, 0.5)]].concat(desk), p);
    }
    /* where the four corners of the monitor's glass are on the page: left top, right top, right bottom, left bottom */
    o.glass = function () { var m = o.mon, c = o.vp, x = m.w / 2, y = m.h / 2; return [[-x, y], [x, y], [x, -y], [-x, -y]].map(function (a) { return pt(c, m.x + a[0], m.y + a[1], -21.399); }); };
    function pt(m, x, y, z) { var w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * H]; }
    function paint(vp, t, q, w, h, open) { use(P.room); common(vp, t, q, w, h, LM); i1('uUi', 6); i1('uLab', 7); f1('uMz', -21.38); v4('uMon', [o.mon.x, o.mon.y, o.mon.w, o.mon.h]); v4('uLamp', LAMP); v3('uGlow', [0.42, 0.62, 1]); f1('uOpen', open); f1('uText', o.text); f1('uDof', o.dof); gl.enable(gl.CULL_FACE); [G.rb, G.ry, G.rz].forEach(draw); gl.disable(gl.CULL_FACE); folk(vp, t, q, w, h); }
    /* pose: null for the walk, or the city's camera and where the room stands in the city; then part is the piece of the
       picture the window covers, and mi how much the floor mirrors */
    o.draw = function (p, t, dst, w, h, pose, off, inner, part, mi) {
      var vp, k, open = 0;
      if (pose) { vp = mul(mul(pose[0], pose[1]), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, off[0], off[1], off[2], 1])); cam = [cam[0] - off[0], cam[1] - off[1], cam[2] - off[2]]; }
      else { k = walk(p); cam = [k[0] + Math.sin(t * 0.21) * 0.006 * step(S.open, S.aisle, p) * (1 - step(0.6, S.desk, p)), k[1], k[2]]; vp = mul(proj(k[8], W / H, k[6], k[7], Math.min(0.08, (cam[2] + 21.4) * 0.6), 60), look(cam, [k[3], k[4], k[5]])); }
      if (!pose) mi = 1; o.dof = pose ? 0 : step(S.door + 0.02, S.desk + 0.01, p); o.vp = vp; o.text = pose ? 0 : step(0.611, 0.619, p); if (inner) open = step(S.into - 0.012, S.into + 0.012, p);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0.004, 0.005, 0.007, 1);
      bind(0, T.n); bind(3, T.rs); bind(4, null); bind(6, T.u); bind(7, T.lb);
      if (ref && mi > 0 && cam[2] > -22) { var mv = mul(vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); clear(ref.f, ref.w, ref.h); gl.frontFace(gl.CW); paint(mv, t, 3, ref.w, ref.h, 0); gl.frontFace(gl.CCW); ripe(ref); }
      var r4 = ref ? ref.t : null;
      if (part) { gl.enable(gl.SCISSOR_TEST); var x0 = Math.floor(part[0] * w), y0 = Math.floor(part[1] * h); gl.scissor(x0, y0, Math.ceil(part[2] * w) - x0, Math.ceil(part[3] * h) - y0); }
      clear(dst, w, h); if (open > 0) bind(4, port.t); paint(vp, t, level, w, h, open); bind(4, r4);
      use(P.rfl); common(vp, t, ref && mi > 0 ? level : 3, w, h, LM); f1('uMo', 1 - mi); f1('uMz', -21.38); v4('uMon', [o.mon.x, o.mon.y, o.mon.w, o.mon.h]); v4('uLamp', LAMP); v3('uGlow', [0.42, 0.62, 1]); gl.uniform4fv(loc('uFt[0]'), FT); draw(G.fl || (G.fl = batch(quad(), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])));
      gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1);
    };
    return o;
  })();

  /* ---------- the implant: a dark board as wide as a city, thousands of parts that look alike. One of them only looks
     alike. A beam of light searches, stops on it, and shows what it is and where its threads go ---------- */
  var Implant = (function () {
    var COM = BASE + `uniform vec4 uBeam;uniform vec3 uDir;uniform float uFind;
const vec3 GOLD=vec3(1.,.63,.20);
/* how much of the beam reaches a place */
float beam(vec3 p,vec3 n,bool s){vec3 l=p-uBeam.xyz;float d=length(l);float c=dot(l/d,uDir);float e=smoothstep(uBeam.w-.010,uBeam.w+.014,c);if(e<=0.)return 0.;
  e*=.75+.25*smoothstep(uBeam.w,1.,c);return s?e*shade(p,n,.03,.0016):e;}
vec3 fogc(vec3 c,vec3 p){float d=length(p-uCam);return mix(c,vec3(.0050,.0072,.0125),1.-exp(-max(d-9.,0.)*.030));}
/* threads run from the one to the others: along the board's own lines, then up into the parts they use */
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t);}
`;
    var F = HEAD + COM + `in vec3 P,L,N,NL,U;flat in vec3 S,C;flat in float M,R;out vec4 o;
void main(){vec3 n=normalize(N),V=normalize(uCam-P);float px=length(fwidth(P))*.6,a=.34,sp=1.;vec3 c=C;int m=int(M+.5);float b=beam(P,n,uQ<3),lamp=max(dot(n,-uDir),0.);
  vec2 u=L.xz;vec3 e=vec3(0);
  if(m==1||m==5){/* a chip: matt lid, bevelled rim, a printed line or two, a mark at pin one */
    vec2 h=S.xz*.5,q=h-abs(u);float r=min(q.x,q.y);if(NL.y>.5){float w=max(px,.012);
      c*=.86+.3*nz(P.xz*1.3).r+.10*nz(P.xz*11.).g;c=mix(c*1.5,c,smoothstep(.02-w*.5,.05+w,r));n=normalize(n+vec3(sign(u.x)*(1.-smoothstep(.0,.07,q.x)),0,sign(u.y)*(1.-smoothstep(.0,.07,q.y)))*.5);
      vec2 g=(u+h*vec2(.62,.18))/vec2(.085,.17);float ro=floor(g.y),ch=h1(vec3(floor(g),R*40.));float t=step(0.,g.x)*step(g.x,ro<1.?11.:7.)*step(0.,ro)*step(ro,1.)*step(.22,ch)*step(abs(fract(g.x)-.45),.33)*step(abs(fract(g.y)-.4),.30*(.5+.5*ch));
      c+=t*vec3(.045)*smoothstep(.09,.02,px);c*=1.-.45*smoothstep(.10+w,.10-w,length(u-h*vec2(-.80,-.72)));}
    a=.40;
  }else if(m==2){a=.24;sp=2.4; /* metal legs and lids */
  }else if(m==3){a=.16;sp=2.;}
  float am=.45+.55*smoothstep(0.,.5,P.y);
  vec3 sky=vec3(.0085,.0130,.0240)*(.6+.6*n.y)*am;vec3 rm=normalize(vec3(.35,.35,-1.));
  vec3 H=normalize(rm+V),K=normalize(V-uDir);float f=.04+.6*pow(1.-max(dot(n,V),0.),5.);
  vec3 col=c*(sky*3.2+vec3(.10,.14,.24)*max(dot(n,rm),0.)*.8*am+GOLD*vec3(1.,1.25,1.7)*b*lamp*5.6)+sp*(vec3(.20,.30,.52)*ggx(max(dot(n,H),0.),a)*.05*am*step(0.,dot(n,rm))+GOLD*vec3(1.,1.2,1.6)*b*ggx(max(dot(n,K),0.),a)*.35)*(.3+f*3.);
  if(m==5){/* the one. In the light its lid turns to dark glass and the thing beneath it shows */
    float w=smoothstep(.05,.9,b)*uFind;w=max(w,uFind*uFind*.9);vec3 v=-V;float g=0.;vec3 acc=vec3(0);
    /* look down into it: four layers of roots, each a little deeper */
    if(NL.y>.5||NL.z>.5)for(int i=0;i<5;i++){float d=.05+float(i)*.075;vec3 q=NL.y>.5?P+v*d/max(-v.y,.15):P+v*d/max(-v.z,.15);vec2 k=NL.y>.5?q.xz:q.xy*vec2(1.,1.6)+vec2(0.,3.);
      float r=length((q.xz)*vec2(.75,1.));vec2 wv=(nz(k*.06+float(i)*.21).rg-.5)*.5;float x=abs(nz(k*.055+wv*.10+float(i)*.37).b-.5),y=abs(nz(k*.10+wv*.12+float(i)*.11).a-.5);
      float t=smoothstep(.045,.004,x)*1.1+smoothstep(.030,.0,y)*.45;float pu=.6+.4*sin(r*5.-uT*2.2+float(i));acc+=mix(GOLD*1.25,vec3(1.,.28,.06),float(i)/5.)*t*pu*exp(-float(i)*.42)*(.35+1.3*smoothstep(1.9,.2,r));}
    vec2 q2=S.xz*.5-abs(u);float rim=smoothstep(.09,.0,min(q2.x,q2.y));
    vec3 gw=vec3(.004,.004,.005)+acc*.62+(NL.y>.5?rim*GOLD*.8:vec3(0.))+vec3(.3,.4,.6)*f*.05+GOLD*b*ggx(max(dot(n,K),0.),.12)*.12;col=mix(col,gw,w);}
  if(m==6){/* a thread that has come up into a part */float w=max(b,.45)*uFind;col=mix(vec3(.004),GOLD*(1.3+1.*sin(P.y*9.-uT*4.+R*20.)),w);}
  if(m==7)col=C*(.55+.45*step(.4,h1(vec3(R*99.,floor(uT*(.6+R*2.)),1.))));
  o=vec4(fogc(col,P),1.);}`;
    var FL = HEAD + COM + `in vec3 P;uniform vec4 uTo[4];out vec4 o;
void main(){vec3 n=vec3(0,1,0),V=normalize(uCam-P);float px=length(fwidth(P.xz))*.7,b=beam(P,n,uQ<3);vec2 p=P.xz;
  vec3 c=vec3(.0105,.0150,.0190)*(.8+.4*nz(p*.23).r);
  /* fine copper lines in bundles, turned by blocks */
  vec2 k=floor(p/vec2(5.2,3.9));float h=h1(vec3(k,3.)),l=0.;vec2 q=h<.5?p:p.yx;float s=.17,x=abs(fract(q.x/s)-.5)*s,on=step(.42,h1(vec3(floor(q.x/s),k.y+k.x*7.,2.)))*step(abs(fract(q.x/(s*9.))-.5),.36);
  l=on*smoothstep(.030+px,.030-px,x)*smoothstep(.4,.06,px);
  c=mix(c,vec3(.040,.052,.058),l*.8);vec2 v=fract(p/.65)-.5;float vi=smoothstep(.075+px,.06,length(v))*step(.72,h1(vec3(floor(p/.65),1.)));c=mix(c,vec3(.10,.075,.035),vi*smoothstep(.3,.06,px));
  vec3 rm=normalize(vec3(.35,.35,-1.)),K=normalize(V-uDir);
  vec3 col=c*(vec3(.030,.045,.080)+GOLD*vec3(1.,1.25,1.7)*b*(-uDir.y)*5.2)+vec3(.2,.3,.52)*ggx(max(dot(normalize(rm+V),n),0.),.32)*.012+GOLD*b*ggx(max(dot(K,n),0.),.30)*(.05+.25*l);
  /* the threads, with small pulses that run outward */
  float g=0.,gw=0.;for(int i=0;i<4;i++){vec2 a=uTo[i].xy,z=uTo[i].zw,m=vec2(i<2?z.x:a.x,i<2?a.y:z.y);float d1=seg(p,a,m),d2=seg(p,m,z),d=min(d1,d2);float t=d1<d2?length(p-a):length(m-a)+length(p-m);
    float w=max(.028,px),r=smoothstep(uFind*26.-1.,uFind*26.-3.,t);g+=smoothstep(w*1.6,w*.5,d)*(.028/w)*(.55+1.9*pow(.5+.5*sin(t*1.5-uT*3.),8.))*r;gw+=exp(-d*3.6)*.10*r;}
  col+=GOLD*(g*1.7+gw)*max(b,.40)*uFind;
  /* shade under the parts */
  o=vec4(fogc(col,P),1.);}`;
    var FV = HEAD + `layout(location=0) in vec3 aP;uniform mat4 uVP;out vec3 P;void main(){P=vec3(aP.x*150.,0.,aP.z*150.-25.);gl_Position=uVP*vec4(P,1.);}`;
    /* the air: dark, and the beam itself, cut by what stands in it */
    var AIR = HEAD + COM + `in vec2 q;uniform mat4 uInv;uniform float uAdd;out vec4 o;
void main(){vec4 a=uInv*vec4(q*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);if(uAdd<.5){o=vec4(vec3(.0050,.0072,.0125)*(1.-.5*clamp(d.y*3.,0.,1.)),1.);return;}
  float e=d.y<-.001?min(-uCam.y/d.y,60.):60.,s=0.;
  /* only the part of the ray near the beam: closest point to its axis */
  vec3 w=uCam-uBeam.xyz;float b=dot(d,uDir),t0=(b*dot(w,uDir)-dot(w,d))/max(1.-b*b,.02),r=7.;float A=clamp(t0-r,0.,e),B=clamp(t0+r,0.,e);if(B<=A)discard;
  float j=h1(vec3(gl_FragCoord.xy,uT));for(int i=0;i<12;i++){vec3 p=uCam+d*mix(A,B,(float(i)+j)/12.);float k=beam(p,vec3(0),uQ<2);s+=k*(.6+.8*nz(p.xz*.05+vec2(uT*.006,p.y*.05)).r)/(1.+.012*dot(p-uBeam.xyz,p-uBeam.xyz));}
  o=vec4(GOLD*vec3(1.,1.15,1.4)*s/12.*(B-A)*.0135,0.);}`;
    var DF = HEAD + `out vec4 o;void main(){o=vec4(1);}`;
    var o = {}, TO = new Float32Array([0, 0, 8.4, -3.6, 0, 0, -8.4, -7.2, 0, 0, 4.2, -10.8, 0, 0, -4.2, 3.6]);
    o.make = function () { return { imp: prog(OBJV, F), ibd: prog(FV, FL), iai: prog(FSV, AIR), idp: prog(OBJV, DF) }; };
    var L, Y, r, row;
    o.steps = [function () { L = []; Y = []; r = rng(21); row = -14; }, function () {
      var i, j, k, x, z;
      function A(l, x, y, z, yaw, sx, sy, sz, m, c, seed) { l.push(x, y, z, yaw, sx, sy, sz, m, c[0], c[1], c[2], seed === undefined ? r() : seed); }
      var LID = [0.050, 0.053, 0.060], LEG = [0.16, 0.165, 0.18], to = {}; for (i = 0; i < 4; i++) to[Math.round(TO[i * 4 + 2] / 4.2) + ',' + Math.round(TO[i * 4 + 3] / 3.6)] = 1;
      for (j = row, row += 2; j < Math.min(row, 5); j++) for (i = -13; i < 14; i++) {
        x = i * 4.2; z = j * 3.6; var one = !i && !j, big = !one && !to[i + ',' + j] && (Math.abs(i) > 1 || j < -2 || j > 1) && r() < 0.07, far = Math.abs(i) > 6 || j < -8;
        if (big) { A(L, x, 0, z, 0, 3.3, 0.5, 2.9, 2, [0.10, 0.105, 0.115]); for (k = 0; k < 11; k++) A(L, x - 1.45 + k * 0.29, 0.5, z, 0, 0.07, 1.0 + (r() < 0.5 ? 0.5 : 0), 2.7, 2, [0.085, 0.09, 0.10]); }
        else if (!one && !to[i + ',' + j] && r() < 0.09 && (i || j)) { for (k = 0; k < 6; k++) { var a = x - 1.2 + (k % 3) * 1.2, b = z - 0.6 + (k > 2 ? 1.2 : 0), hh = 0.7 + (k % 2) * 0.25; A(Y, a, 0, b, 0, 0.72, hh, 0.72, 2, [0.10, 0.105, 0.12]); A(Y, a, hh, b, 0, 0.62, 0.02, 0.62, 2, [0.2, 0.21, 0.23]); } }
        else { A(L, x, 0.09, z, 0, 2.7, 0.42, 1.9, one ? 5 : 1, LID, one ? 0.5 : r()); if (!far) for (k = 0; k < 9; k++) { A(L, x - 1.16 + k * 0.29, 0, z + 1.02, 0, 0.10, 0.2, 0.2, 2, LEG); A(L, x - 1.16 + k * 0.29, 0, z - 1.02, 0, 0.10, 0.2, 0.2, 2, LEG); } }
        if (!far) for (k = 0; k < 5; k++) A(L, x - 1.5 + k * 0.62 + r() * 0.2, 0, z + 1.62 + r() * 0.25, 0, 0.2, 0.14, 0.11, r() < 0.3 ? 2 : 3, r() < 0.5 ? [0.11, 0.075, 0.045] : [0.06, 0.06, 0.066]);
        if (!one && r() < 0.12 && j < 1) A(L, x + 1.75, 0, z - 1.3, 0, 0.09, 0.09, 0.09, 7, r() < 0.75 ? [0.35, 0.75, 1.6] : [0.4, 1.3, 0.7]);
      }
      if (row < 5) return 1; /* two rows of boards at a time */
      for (i = 0; i < 4; i++) for (k = 0; k < 4; k++) A(L, TO[i * 4 + 2] + (k - 1.5) * 0.29, 0, TO[i * 4 + 3] + (i < 2 ? 0.98 : i === 3 ? -0.98 : 0.98), 0, 0.045, 0.52, 0.045, 6, [1, 1, 1]);
    }, function () {
      G.ib = batch(box(), L); G.iy = batch(cyl(), Y); G.ifl = batch(quad(), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); T.is = depthTex(small ? 1024 : 2048);
    }];
    function pose(p) {
      return tall ? flow([[S.into - 0.014, 1, 30, 14, 0, 0, -4, 0, 0], [S.implant + 0.012, 3.4, 11, 13.5, 0, 0, -1.2, 0.02, 0.40], [0.9, 2.0, 8.6, 11.2, 0, 0, -0.6, 0.0, 0.52], [S.rise, 1.6, 9.2, 11.0, 0, 0, -0.4, 0, 0.5], [S.back, 0.2, 44, 5, 0, 0, -0.5, 0, 0]], p)
        : flow([[S.into - 0.014, 2, 30, 14, 0, 0, -4, 0, 0], [S.implant + 0.012, 7.4, 8.6, 15.0, 0, 0, -2, -0.2, 0.12], [0.9, 5.2, 5.6, 10.6, 0, 0.2, -1.0, -0.42, 0.26], [S.rise, 4.4, 6.4, 10.4, 0, 0.2, -0.8, -0.4, 0.24], [S.back, 0.4, 44, 5, 0, 0, -0.5, 0, 0]], p);
    }
    o.draw = function (p, t, dst, w, h) {
      var k = pose(p), ty = tall ? 0.52 : 0.36, vp, e = clamp((p - S.implant) / (0.892 - S.implant)), s = ease(clamp(e / 0.74)), f = step(0.70, 0.98, e), up = step(S.rise - 0.004, S.back, p);
      cam = [k[0] + Math.sin(t * 0.11) * 0.10, k[1] + Math.sin(t * 0.083) * 0.05, k[2]]; vp = mul(proj(ty, W / H, k[6], k[7], 0.3, 160), look(cam, [k[3], k[4], k[5]]));
      o.at = [((vp[4] * 0.5 + vp[12]) / (vp[7] * 0.5 + vp[15]) * 0.5 + 0.5) * W, (0.5 - (vp[5] * 0.5 + vp[13]) / (vp[7] * 0.5 + vp[15]) * 0.5) * H];
      /* the beam wanders over the rows, and comes to rest */
      var q = 1 - s, tx = Math.sin(s * 9.2 + 0.6) * 9.5 * q + 5 * q * q, tz = -15 * q * q + Math.cos(s * 7) * 3.0 * q, B = [-6 + tx * 0.35, 21, -7 + tz * 0.4], dir = norm([tx - B[0], 0.2 - B[1], tz - B[2]]), cone = mix(0.992, 0.9905, f) - up * 0.05;
      var LM = mul(proj(Math.tan(Math.acos(cone - 0.012)) * 1.05, 1, 0, 0, 6, 34), look(B, [B[0] + dir[0], B[1] + dir[1], B[2] + dir[2]], [0, 0, -1]));
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE);
      if (level < 3) { var fb = gl.createFramebuffer(), n = small ? 1024 : 2048; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.is, 0); gl.drawBuffers([gl.NONE]); bind(3, null); clear(fb, n, n); use(P.idp); m4('uVP', LM); f1('uT', 0); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); draw(G.ib); draw(G.iy); gl.disable(gl.POLYGON_OFFSET_FILL); gl.deleteFramebuffer(fb); }
      function set(pr, q) { use(pr); common(vp, t, q, w, h, LM); v4('uBeam', [B[0], B[1], B[2], cone]); v3('uDir', dir); f1('uFind', f); }
      clear(dst, w, h); bind(0, T.n); bind(3, T.is); bind(4, null);
      gl.enable(gl.CULL_FACE); set(P.imp, level); draw(G.ib); draw(G.iy); gl.disable(gl.CULL_FACE);
      set(P.ibd, level); gl.uniform4fv(loc('uTo[0]'), TO); draw(G.ifl);
      set(P.iai, level); m4('uInv', invert(vp)); f1('uAdd', 0); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
      f1('uAdd', 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    };
    return o;
  })();

  /* ---------- the words on the workstation and the implant's list: plain 2D text, at the page's own sharpness ---------- */
  var MONO = '"Geist Mono", ui-monospace, monospace', INK = '#ededef', DIM = '#a1a1aa', RED = '#ff6a6e', PINK = '#ffa6a9', LIGHT = '#ffc53d';
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function txt(c, s, x, y, col, wt, size, al) { c.font = wt + ' ' + size.toFixed(2) + 'px ' + MONO; c.fillStyle = col; c.textAlign = al || 'left'; c.fillText(s, x, y); return c.measureText(s).width; }
  function hexRow(n, time) {
    var s = (n * 16).toString(16), out, i; while (s.length < 4) s = '0' + s; out = s + '  ';
    for (i = 0; i < 12; i++) { var v = Math.floor(rnd(n * 97 + i + Math.floor(time * 3)) * 256).toString(16); out += (v.length < 2 ? '0' + v : v) + ' '; }
    return out;
  }
  var TASKS = [['System', 4], ['svchost.exe', 812], ['lsass.exe', 688], ['services.exe', 672], ['w3wp.exe', 3120], ['sqlservr.exe', 2244], ['dns.exe', 1908], ['sysupdate.exe', 4412, 1], ['spoolsv.exe', 1532], ['taskhostw.exe', 3876], ['explorer.exe', 5012]], BAD = 7;
  /* what the list of tasks shows at ev 0 to 1: alert, opened, scanned, the verdict. On a small screen each part waits
     until the camera is there */
  function acts(ev) { return zo ? [step(0.04, 0.11, ev), step(0.20, 0.31, ev), clamp((ev - 0.60) / 0.22), step(0.84, 0.88, ev)] : [step(0.10, 0.18, ev), step(0.32, 0.46, ev), clamp((ev - 0.5) / 0.28), step(0.80, 0.86, ev)]; }
  /* the list of tasks fills the monitor: x y w h on the canvas */
  function tasks(c, X, Y, w, h, ev, time) {
    var pad = w * 0.03, alert = 1.25, ph = 6.6, rh = h / (alert + 3.5 + TASKS.length + ph + 0.35), fs = Math.min(rh * 0.56, w / 62), top = Y + rh * (alert + 3.5);
    var A = acts(ev), flag = A[0], ex = A[1], sc = A[2];
    c.save(); c.beginPath(); c.rect(X, Y, w, h); c.clip(); c.textBaseline = 'middle';
    function fill(col, x, y, a, b) { c.fillStyle = col; c.fillRect(x, y, a, b); }
    fill('rgba(255,255,255,0.035)', X, Y, w, rh * alert);
    txt(c, 'Tasks  /  WS-14', X + pad, Y + rh * alert * 0.52, '#c9cbd2', 600, fs);
    c.strokeStyle = '#8b8e98'; c.lineWidth = Math.max(1, fs * 0.09); var bx = X + w - pad - fs * 0.4, by = Y + rh * alert * 0.5, q = fs * 0.34;
    c.beginPath(); c.moveTo(bx - q, by - q); c.lineTo(bx + q, by + q); c.moveTo(bx + q, by - q); c.lineTo(bx - q, by + q); c.moveTo(bx - fs * 4 - q, by); c.lineTo(bx - fs * 4 + q, by); c.stroke(); c.strokeRect(bx - fs * 2 - q, by - q, q * 2, q * 2);
    /* the line for alerts: empty until there is one */
    if (flag > 0) { fill('rgba(255,90,95,' + 0.13 * flag + ')', X, Y + rh * alert, w, rh * 1.1); c.globalAlpha = flag; txt(c, 'ALERT  /  UNEXPECTED TASK  /  sysupdate.exe', X + pad, Y + rh * (alert + 0.56), RED, 700, fs * 0.95); c.globalAlpha = 1; }
    var tx = X + pad, ty = Y + rh * (alert + 1.75);
    ['Processes', 'Performance', 'Services', 'Startup', 'Users'].forEach(function (s, i) { var tw = txt(c, s, tx, ty, i ? '#8b8e98' : INK, 500, fs); if (!i) fill('#5b8def', tx, ty + rh * 0.45, tw, Math.max(1.5, fs * 0.13)); tx += tw + fs * 2.2; });
    var col = [['Name', 0.05], ['PID', 0.42], ['CPU', 0.55], ['Memory', 0.68], ['Network', 0.84]];
    fill('rgba(255,255,255,0.03)', X, Y + rh * (alert + 2.45), w, rh); fill('rgba(255,255,255,0.10)', X, top - 1, w, 1);
    col.forEach(function (k) { txt(c, k[0], X + w * k[1], Y + rh * (alert + 2.97), '#9a9da6', 600, fs * 0.9); });
    TASKS.forEach(function (k, i) {
      var bad = !!k[2], y = top + i * rh + (i > BAD ? ph * rh * ex : 0), my = y + rh * 0.52, red = bad && flag > 0.5;
      var cpu = bad ? mix(1.2, 24, flag) + 4 * Math.sin(time * 1.6) * flag : 0.3 + 6 * Math.abs(Math.sin(time * (0.16 + rnd(i * 7) * 0.4) + i)) * rnd(i * 3 + 1);
      if (i % 2) fill('rgba(255,255,255,0.022)', X, y, w, rh);
      if (bad && flag > 0) fill('rgba(255,90,95,' + 0.16 * flag + ')', X, y, w, rh);
      if (bad && ex > 0) fill(RED, X, y, Math.max(2, fs * 0.2), rh + ph * rh * ex);
      var nx = X + w * col[0][1], ink = red ? PINK : '#d4d6dc';
      if (bad) txt(c, ex > 0.5 ? 'v' : '>', nx - fs * 1.1, my, red ? RED : '#8b8e98', 600, fs * 0.85);
      var nw = txt(c, k[0], nx, my, ink, red ? 700 : 500, fs);
      if (red) txt(c, 'NOT EXPECTED', nx + nw + fs, my, RED, 700, fs * (zo ? 0.92 : 0.78));
      [String(k[1]), cpu.toFixed(1) + '%', (20 + rnd(i * 11) * 420 + (bad ? 30 * flag : 0)).toFixed(1) + ' MB', bad ? (red ? '1.2 Mbps' : '0 Mbps') : rnd(i * 5) > 0.6 ? (rnd(i + 2) * 0.9).toFixed(1) + ' Mbps' : '0 Mbps'].slice(0, col.length - 1).forEach(function (v, j) { txt(c, v, X + w * col[j + 1][1], my, red ? PINK : '#a8abb4', 500, fs); });
    });
    if (ex > 0) { /* the opened task: what it says it is, then the scan of its code */
      var y0 = top + (BAD + 1) * rh, lh = rh * 0.98, dx = X + w * col[0][1], kw = fs * 5.6, y = y0 + rh * 0.75, half = w * 0.5;
      c.save(); c.beginPath(); c.rect(X, y0, w, ph * rh * ex); c.clip(); fill('rgba(60,14,18,0.35)', X, y0, w, ph * rh);
      [['Path', 'C:\\ProgramData\\Update\\sysupdate.exe'], ['Signed', 'no'], ['Parent', 'services.exe, at logon'], ['Network', 'unknown host :443, every 60 s']].forEach(function (d, i) {
        var f = fs * 0.92, room = X + half - dx - kw, m; txt(c, d[0], dx, y + i * lh, '#9a9da6', 500, f); c.font = '500 ' + f + 'px ' + MONO; m = c.measureText(d[1]).width; if (m > room) f *= room / m; txt(c, d[1], dx + kw, y + i * lh, i % 2 ? PINK : INK, 500, f);
      });
      var sx = X + w * 0.55, sy = y, sw = X + w - pad - sx, hy = sy + lh * 1.15, st = lh * 0.86, n = 5, hit = { 1: 'beacon', 3: 'inject', 4: 'creds' }, i;
      txt(c, sc < 1 ? 'SCANNING  ' + Math.floor(sc * 100) + '%' : 'SCAN COMPLETE', sx, sy, sc < 1 ? LIGHT : '#c9cbd2', 700, fs * 0.92);
      fill('rgba(255,255,255,0.12)', sx, sy + lh * 0.52, sw, 2); fill(LIGHT, sx, sy + lh * 0.52, sw * sc, 2);
      for (i = 0; i < n; i++) { var ly = hy + i * st, hh = sc * n > i + 0.6 && hit[i]; if (hh) fill('rgba(255,90,95,0.18)', sx - 4, ly - st * 0.46, sw + 8, st * 0.92);
        c.save(); c.beginPath(); c.rect(sx, ly - st, sw - fs * 4.6, st * 2); c.clip(); txt(c, hexRow(i + 40, sc < 1 ? time : 40), sx, ly, hh ? PINK : '#7d808a', 500, fs * 0.86); c.restore(); if (hh) txt(c, hit[i], sx + sw, ly, RED, 700, fs * 0.86, 'right'); }
      if (sc > 0 && sc < 1) fill('rgba(255,197,61,0.8)', sx - 4, hy - st * 0.5 + sc * n * st, sw + 8, 1.5);
      var va = A[3]; if (va > 0) { c.globalAlpha = va; var vy = hy + n * st + rh * 0.12, f2 = fs * 0.95; c.font = '700 ' + f2 + 'px ' + MONO; var vw = c.measureText('MALICIOUS').width + fs * 1.2; fill('#ff5a5f', sx, vy - f2 * 0.85, vw, f2 * 1.7); txt(c, 'MALICIOUS', sx + fs * 0.6, vy, '#140608', 700, f2); var s2 = 'beacon, injection, credential read', r2 = sw - vw - fs * 0.8, f3 = fs * 0.88; c.font = '500 ' + f3 + 'px ' + MONO; var m2 = c.measureText(s2).width; txt(c, s2, sx + vw + fs * 0.8, vy, PINK, 500, Math.min(f3, f3 * r2 / m2)); c.globalAlpha = 1; }
      c.restore();
    }
    c.restore();
  }
  /* rows: kind, key, value, marked by the light, MITRE ATT&CK Enterprise technique (only where the row shows it) */
  var CODE = [['h', 'sysupdate.exe', 'PID 4412  /  MALICIOUS'], ['s', 'WHERE IT HIDES'], ['l', 'path', 'C:\\ProgramData\\Update\\sysupdate.exe'], ['l', 'name', 'made to look like a system update', 0, 'T1036'],
    ['s', 'HOW IT STAYS'], ['l', 'run key', 'HKLM\\...\\Run\\SysUpdate', 1, 'T1547.001'], ['l', 'task', 'scheduled task SysUpdate, at logon', 1, 'T1053.005'],
    ['s', 'WHAT IT DOES'], ['l', 'beacon', 'every 60 s  ->  unknown host :443', 1, 'T1071.001'], ['l', 'inject', '->  w3wp.exe, lsass.exe', 1, 'T1055'], ['l', 'read', '->  SQL Server credentials', 1], ['s', 'ITS CODE, DECODED'], ['x'], ['x'], ['x'], ['x']];
  /* no box: a hairline from the thing itself, and the list beside it. ev 0 to 1, al how much it shows */
  function code(c, ev, time, al, at) {
    var x, y, w, fs, lh, i, n = CODE.length;
    if (tall) { x = W * 0.055; w = W * 0.89; fs = Math.min(w / 32.5, H * 0.0157); lh = fs * 1.62; y = H * 0.268; if (small) { /* all of it if it fits above the caption, without the decoded lines if not */ if (CT - lh * 14.6 < H * 0.21) n = 11; y = Math.min(y, Math.max(H * 0.2, CT - lh * (n - 0.4))); } }
    else if (small) { w = Math.min(W * 0.44, 420); x = W - 22 - w; fs = Math.min(H * 0.0225, w / 38); lh = fs * 1.85; y = (H - lh * n) * 0.62; }
    else { w = Math.min(W * 0.40, 660); x = W - Math.max(W * 0.075, 84) - w; fs = Math.min(H * 0.0172, w / 44); lh = fs * 2.02; y = (H - lh * n) * 0.48; }
    c.save(); c.textBaseline = 'middle'; var find = step(0.62, 0.8, ev), sw = clamp((ev - 0.25) / 0.45), dy = 0;
    /* calm behind the words */
    var g = tall ? c.createLinearGradient(0, y - 40, 0, y + lh * n + 30) : c.createLinearGradient(x - 130, 0, x + 60, 0);
    if (tall) { g.addColorStop(0, 'rgba(5,6,9,0)'); g.addColorStop(0.12, 'rgba(5,6,9,0.80)'); g.addColorStop(1, 'rgba(5,6,9,0.86)'); } else { g.addColorStop(0, 'rgba(5,6,9,0)'); g.addColorStop(1, 'rgba(5,6,9,0.72)'); }
    c.globalAlpha = al; c.fillStyle = g; if (tall) c.fillRect(0, y - 40, W, H - y + 40); else c.fillRect(x - 130, 0, W - x + 130, H);
    for (i = 0; i < n; i++) {
      var k = CODE[i], ly = y + i * lh + (k[0] === 's' ? lh * 0.16 : 0), show = clamp(ev * 7 - i * 0.13), lit = sw * n > i + 0.5 && k[3], ex = x + w; if (show <= 0) continue; c.globalAlpha = al * show;
      if (k[0] === 'h') { txt(c, k[1], x, ly, PINK, 700, fs * 1.35); txt(c, k[2], ex, ly, RED, 500, fs * 0.9, 'right'); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(x, ly + lh * 0.62, w, 1); }
      else if (k[0] === 's') txt(c, k[1], x, ly + lh * 0.12, '#8b8b94', 600, fs * 0.82);
      else if (k[0] === 'l') {
        if (lit) { c.fillStyle = 'rgba(255,197,61,0.11)'; c.fillRect(x - 10, ly - lh * 0.44, w + 20, lh * 0.88); c.fillStyle = LIGHT; c.fillRect(x - 10, ly - lh * 0.44, 2, lh * 0.88); }
        txt(c, k[1], x, ly, lit ? LIGHT : DIM, 500, fs); var kw = fs * (tall ? 4.7 : 6.2), tw = k[4] ? txt(c, k[4], ex, ly, lit ? LIGHT : 'rgba(255,197,61,0.75)', 600, fs * 0.8, 'right') : 0;
        c.font = '500 ' + fs + 'px ' + MONO; var m = c.measureText(k[2]).width, rm = w - kw - tw - fs * 0.7; txt(c, k[2], x + kw, ly, lit ? '#ffe6a3' : INK, 500, m > rm ? fs * rm / m : fs);
      } else { c.save(); c.beginPath(); c.rect(x, ly - lh, w, lh * 2); c.clip(); txt(c, hexRow(i, ev < 1 ? time : 40), x, ly, 'rgba(255,166,169,0.62)', 500, fs * 0.92); c.restore(); }
    }
    if (find > 0 && at) { /* the thing itself is named, and tied to its list */
      c.globalAlpha = al * find; var f = Math.max(10.5, Math.min(12, fs * 1.02)), s = 'IMPLANT FOUND', tx, ty; c.font = '600 ' + f + 'px ' + MONO; var z = c.measureText(s).width + f * 1.3;
      if (tall) { tx = Math.min(W - z - 14, at[0] + W * 0.12); ty = Math.max(72, at[1] - H * 0.085); } else { tx = at[0] + W * 0.045; ty = at[1] - H * 0.17; }
      c.strokeStyle = LIGHT; c.lineWidth = 1; c.beginPath(); c.moveTo(at[0], at[1]); c.lineTo(tx, ty); c.lineTo(tall ? tx : mix(tx, x - 24, find), ty); c.stroke(); c.fillStyle = LIGHT; c.beginPath(); c.arc(at[0], at[1], 3, 0, 6.3); c.fill();
      c.fillRect(tx, ty - f * 0.95, z, f * 1.9); txt(c, s, tx + f * 0.65, ty + 0.5, '#0a0803', 600, f);
    }
    c.restore();
  }
  /* ---------- work that needs no picture: noise, the city's plan, the people. Workers do it beside the page and hand
     over plain numbers, which the page then gives to the graphics card one at a time. A computer or phone with cores to
     spare gets two or three of them, so nobody is without a face for long ---------- */
  var got = {}, inbox = [], hand = null, heard = false, LOC = {}, asked = '';
  function out(k, d) { if (!WK) { got[k] = d; return; } var b = []; Object.keys(d).forEach(function (n) { if (d[n].buffer) b.push(d[n].buffer); }); postMessage({ k: k, d: d }, d.buffer ? [d.buffer] : b); }
  var JOB = { n: function () { return [function () { out('n', noiseData()); }]; }, city: function () { return [function () { out('city', City.job()); }]; }, c: function () { return People.make(false); }, h: function () { return People.make(true); }, f: People.heads, g: People.hands };
  if (WK) {
    var todo = [];
    var turnOf = function () {
      var t = Date.now(), k, L; while (todo.length && Date.now() - t < 30) { k = todo[0]; L = LOC[k] || (LOC[k] = JOB[k]()); L.shift()(); if (!L.length) { postMessage({ done: k }); todo.shift(); } }
      if (todo.length) setTimeout(turnOf, 0); else self.close();
    };
    self.onmessage = function (e) { var m = e.data, i; if (m.order) { small = m.small; todo = m.order; turnOf(); } else if ((i = todo.indexOf(m.first)) > 0) { todo.splice(i, 1); todo.unshift(m.first); } };
    return;
  }
  function fire() { if (hand) hand.forEach(function (w) { w.terminate(); }); hand = null; }
  function hire(p) {
    fire(); got = {}; inbox = []; LOC = {}; heard = false; asked = '';
    try {
      if (!window.Worker || !SELF || !SELF.src) return; var k = navigator.hardwareConcurrency || 2, late = p > S.near - 0.02 && p < S.rise, all = hand = [];
      (k > 5 ? [['n', 'city', 'c'], ['h', 'f'], ['g']] : k > 3 ? [['n', 'city', 'c', 'g'], ['h', 'f']] : [late ? ['n', 'h', 'f', 'g', 'city', 'c'] : ['n', 'city', 'c', 'h', 'f', 'g']]).forEach(function (order) {
        var w = new Worker(SELF.src); all.push(w);
        w.onmessage = function (e) { heard = true; if (all === hand) inbox.push(e.data); };
        w.onerror = function (e) { e.preventDefault(); if (all === hand) fire(); };
        w.postMessage({ small: small, order: order });
      });
      setTimeout(function () { if (all === hand && !heard) fire(); }, 3000);
    } catch (e) { fire(); /* not allowed here: the page does it itself */ }
  }
  function take() { var m = inbox.shift(); if (m.id) People.mesh(m.id, m.V, m.I, m.n0); else if (m.done) got[m.done] = got[m.done] || true; else got[m.k] = m.d; }
  /* 0: it is there. 2: the Worker is at it. 1: a piece of it was done here, and there is more */
  function need(k) {
    var t = performance.now(); while (!got[k] && inbox.length && performance.now() - t < 5) take(); if (got[k]) return 0;
    if (hand) { if (asked !== k) { asked = k; hand.forEach(function (w) { w.postMessage({ first: k }); }); } return 2; }
    var L = LOC[k] || (LOC[k] = JOB[k]()); L.shift()(); if (!L.length) got[k] = got[k] || true; return got[k] ? 0 : 1;
  }

  /* ---------- quality. Each line: points per page point, edge samples, size of the mirror picture, and how much the
     surfaces do (0 full to 3 without mirror). There are two choices: mv while the page moves, which only has to keep up with
     the screen, and rest once it stands still, which only has to be sharp ---------- */
  var LV = small ? [{ d: 2, a: 4, r: 0.6, q: 1 }, { d: 1.5, a: 4, r: 0.6, q: 1 }, { d: 1.25, a: 4, r: 0.6, q: 1 }, { d: 1, a: 0, r: 0.6, q: 2 }, { d: 0.8, a: 0, r: 0, q: 3 }]
    : [{ d: 1.5, a: 4, r: 0.5, q: 0 }, { d: 1, a: 4, r: 0.4, q: 1 }, { d: 0.85, a: 2, r: 0.35, q: 2 }, { d: 0.7, a: 0, r: 0, q: 3 }];
  var mv = small ? 2 : 0, rest = small ? 1 : 0, level = LV[mv].q, SET = [], DP = 0, cz0, main, res, ref, port, tiny, blm = [], ready = false, dead = false, UD = 1, BAR = 0;
  function dims(i) { /* very large screens: never more than 3.2 million points, a phone never more than 1.7 */
    var k = Math.min(DP, LV[i].d, Math.sqrt((small ? 1.7e6 : 3.2e6) / (W * H))); return [Math.round(W * k), Math.round(H * k)]; }
  function size() {
    var r = cv.getBoundingClientRect(), dp = window.devicePixelRatio || 1, w = Math.max(1, r.width), h = Math.max(1, r.height), e = steps[6];
    if (e && !calm) { CT = steps[7].offsetTop + parseFloat(getComputedStyle(e).paddingTop) - 8; zo = small || w / h < 0.85; AT = w / h < 0.85 ? [0, 60, w, e.offsetTop + parseFloat(getComputedStyle(e).paddingTop) - 10] : [Math.min(w * 0.6, e.offsetLeft + e.offsetWidth + 14), 54, w - 8, hero.offsetHeight - 12]; } /* the hero ends where the phone's address bar may begin, the picture goes on below it */
    BAR = calm ? 0 : Math.max(0, 1 - hero.offsetHeight / h);
    if (w === W && h === H && dp === DP && SET.length) return;
    W = w; H = h; DP = dp; tall = W / H < 0.85; KT = KG = '';
    UD = Math.min(dp, 2); uc.width = Math.round(W * UD); uc.height = Math.round(H * UD); ui.setTransform(UD, 0, 0, UD, 0, 0);
    SET.forEach(scrap); SET = []; fit(); pick(rest); last = 0; /* a canvas with a new size is empty: draw in this same frame */
  }
  function scrap(s) { [s.main, s.res, s.port].concat(s.blm).forEach(drop); }
  /* what follows a change of quality: the page's own canvas has the size of the still picture, the mirror one size for both */
  function fit() {
    refit = false; var c = dims(rest), d = small ? [Math.round(W), Math.round(H)] : dims(mv), q = LV[mv]; level = q.q; if (cv.width !== c[0] || cv.height !== c[1]) { cv.width = c[0]; cv.height = c[1]; }
    var a = Math.round(d[0] * q.r), b = Math.round(d[1] * q.r); if (ref && (ref.w !== a || ref.h !== b)) { drop(ref); ref = null; } if (a && !ref) ref = target(a, b, gl.R11F_G11F_B10F, 5);
    SET.forEach(function (s, i) { if (i !== mv && i !== rest) { scrap(s); delete SET[i]; } });
  }
  function pick(i) {
    var o = SET[i]; if (!o) {
      var q = LV[i], d = dims(i), w = d[0], h = d[1], s = Math.min(q.a, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)[0] || 0), k = small ? 0.75 : q.d / 2;
      o = SET[i] = { w: w, h: h, res: target(w, h, gl.R11F_G11F_B10F, s < 2), blm: [], port: target(w, h, gl.R11F_G11F_B10F, 1) };
      if (s > 1) { var m = o.main = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, m.f);
        gl.bindRenderbuffer(gl.RENDERBUFFER, m.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.R11F_G11F_B10F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, m.c);
        gl.bindRenderbuffer(gl.RENDERBUFFER, m.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.d); }
      for (var j = 0, bw = W * k * 2 * w / Math.round(W * Math.min(DP, q.d)), bh = bw * H / W; j < 5; j++) { bw = Math.max(2, bw / 2); bh = Math.max(2, bh / 2); o.blm.push(target(Math.round(bw), Math.round(bh), gl.R11F_G11F_B10F)); }
    }
    main = o.main || null; res = o.res; blm = o.blm; port = o.port; rw = o.w; rh = o.h;
  }
  /* is the screen kept up with? Thirty pictures while the page moves are one look. A screen faster than 100 a second that is
     missed gets a steady half of its rate first; then the picture gets smaller; a step that did not help is taken back,
     because then it is not the graphics card that is slow */
  var win = [], rg = [], pace = 1, was = 0, good = 0, stuck = false, refit = false, capped = false, held = false, gm = -1, gr = -1;
  function change(m, r) { mv = m; rest = Math.min(r, m); win = []; rg = []; good = 0; gm = gr = -1; refit = dirty = true; /* fitted just before the next picture is drawn: it empties the canvas */ }
  function judge(gap, still) {
    if (still) { /* standing still, about thirty pictures a second are asked for */
      rg.push(gap); if (rg.length < 14) return; var m = rg.sort(function (a, b) { return a - b; })[7]; rg = [];
      if (m > 46 && rest < Math.min(mv, small ? 2 : 1) && (gr < 0 || gr > 24)) { /* only for a slow card, and never so far that it looks soft */ held = true; change(mv, rest + 1); } else if (!held && m < 38 && rest > 0 && (gr < 0 || gr * 1.8 < 22)) change(mv, rest - 1); return;
    }
    win.push(gap); if (win.length < 33) return; var g = win.slice(3).sort(function (a, b) { return a - b; }), low = g[6] / pace; win = [];
    if (low > 5 && low < base) base = low; var want = base * pace, late = g.filter(function (x) { return x > want * 1.45; }).length, mean = g.reduce(function (a, b) { return a + b; }) / 30;
    if (late > 7) { good = 0;
      if (pace < 2 && base < 9.5) pace = 2;
      else if (gm >= 0 && gm < want * 0.5) was = 0; /* the card has time left */
      else if (was && mean > was * 0.92 && !stuck) { stuck = true; was = 0; change(mv - 1, rest); }
      else if (!stuck && mv < LV.length - 1) { was = mean; change(mv + 1, rest); }
    } else { was = 0; if (++good > 3 && !capped && !stuck && mv > (small ? 1 : 0) && gm >= 0 && gm * 1.7 < want * 0.55) { capped = true; change(mv - 1, rest); } }
  }
  function clear(f, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }

  /* ---------- making the worlds: the one on screen first, then the next one along the way, a small piece per frame ---------- */
  var ALL = [{ w: Map, a: 0, b: S.city - 0.008, c: S.back - 0.012, d: 1.1, mid: 0.07 }, { w: City, a: S.city - 0.008, b: S.open, c: 2, d: 2, mid: 0.36 }, { w: Room, a: S.near - 0.012, b: S.implant, c: 2, d: 2, mid: 0.55 }, { w: Implant, a: S.into - 0.012, b: S.back - 0.012, c: 2, d: 2, mid: 0.9 }];
  function inside(e, p) { return p >= e.a && p < e.b || p >= e.c && p < e.d; }
  function reset() { P = {}; G = {}; T = {}; shapes = {}; main = res = ref = port = tiny = null; blm = []; SET = []; W = 0; ALL.forEach(function (e) { e.s = 0; e.k = null; e.miss = false; }); }
  function done(list) { return !par || list.every(function (n) { return gl.getProgramParameter(P[n].p, par.COMPLETION_STATUS_KHR); }); }
  function check(list) { return list.some(function (n) { return bad(P[n]); }); }
  /* one small piece of work; true while there is more to do for this world. State: 0 nothing, 1 compiling, 2 being built, 3 ready.
     wait: it is somebody else's turn (the Worker, or the browser's compiler) */
  function work(e, now) {
    var n; e.wait = false;
    if (!e.s) { if (!e.k) { e.k = []; e.m = e.w.make(); } var m = e.m; e.k = Object.keys(m); e.k.forEach(function (q) { P[q] = m[q]; }); e.m = null; e.s = 1; e.i = 0; e.t = performance.now(); }
    else if (e.s === 1) { if (!done(e.k.slice(e.i, e.i + 1)) || !par && !now && performance.now() - e.t < 1500) { e.wait = true; return true; } check([e.k[e.i]]); if (++e.i === e.k.length) { e.s = 2; e.i = 0; } }
    else if (e.i < e.w.steps.length) { n = e.w.steps[e.i]; n = n(); if (!n) e.i++; e.wait = n === 2; }
    else { /* drawn once, very small, so the card has everything ready before it is seen */
      tiny = tiny || target(48, 48, gl.R11F_G11F_B10F, 1); var kp = cam; e.w.draw(e.mid, 40, tiny.f, 48, 48); cam = kp; e.s = 3; e.up = performance.now(); dirty = true;
    }
    return e.s < 3;
  }
  function tend(still) { /* what is needed now, then what comes next. True when it took part of this frame */
    if (dead || !ready) return false; var p = sp < 0 ? progress() : sp, i, e, one = null, t1 = performance.now();
    for (i = 0; i < 4; i++) { e = ALL[i]; if (e.s !== 3 && inside(e, p)) one = e; }
    if (!one && (up === 1 || moved > born)) { var b = 9; for (i = 0; i < 4; i++) { e = ALL[i]; if (e.s !== 3) { var d = e.a - p; if (d < 0) d = 0.5 + p - e.b; if (d < b) { b = d; one = e; } } } if (one && b > 0.42 && one.s === 0) one = null; }
    if (one) { var on = inside(one, p), most = on ? 10 : still ? 5 : 1; while (work(one, on) && one.s === 2 && !one.wait && performance.now() - t1 < most); if (!one.wait) return true; }
    if (inbox.length) { take(); dirty = true; return true; }
    /* no Worker: faces and hands are made here, only while the page stands still */
    var kf = got.f ? 'g' : 'f'; if (!one && !hand && !got[kf] && still && ALL[2].s === 3) { while (need(kf) === 1 && performance.now() - t1 < 6); dirty = true; return true; }
    return false;
  }

  /* ---------- one picture ---------- */
  function flash(p, c, a, b) { return p < c ? step(c - a, c, p) : 1 - step(c, c + b, p); }
  function since(e, ms) { return clamp((performance.now() - e.up) / ms); }
  function render(p, t) {
    var dst = (main || res).f, i, cl, cz = p * 9, W0 = null, A = ALL;
    cl = Math.max(flash(p, S.city - 0.008, 0.028, 0.034), flash(p, S.back - 0.012, 0.017, 0.022));
    gl.clearColor(0, 0, 0, 1);
    for (i = 0; i < 4; i++) if (inside(A[i], p)) { W0 = A[i]; if (i === 1 || i === 2) if (p < W0.b && (i === 1 || p >= S.open)) break; }
    if (!W0 || W0.s !== 3) { clear(dst, rw, rh); cl = 1; cz = t * 0.03; if (W0) W0.miss = true; }
    else {
      if (W0.miss) { var ms = 1 - since(W0, 700); if (ms > 0) { cl = Math.max(cl, ms); dirty = true; } else W0.miss = false; } /* arrived early: the cloud lifts, no cut */
      if (W0.w === City) City.draw(p, t, dst, rw, rh, A[2].s === 3 ? { k: since(A[2], 500), f: function (pose, off, part, mi) { Room.draw(p, t, port.f, port.w, port.h, pose, off, false, part, mi); } } : null);
      else if (W0.w === Room) { var inn = p >= S.into - 0.012 && A[3].s === 3; if (inn) Implant.draw(p, t, port.f, port.w, port.h); Room.draw(p, t, dst, rw, rh, null, null, inn); }
      else W0.w.draw(p, t, dst, rw, rh);
    }
    if (main) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.f); gl.blitFramebuffer(0, 0, rw, rh, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, main.f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); } else { gl.bindFramebuffer(gl.FRAMEBUFFER, res.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
    /* glow */
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    use(P.down); i1('uA', 0);
    for (i = 0; i < 5; i++) { var s = i ? blm[i - 1] : { t: res.t, w: rw, h: rh }; gl.bindFramebuffer(gl.FRAMEBUFFER, blm[i].f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); gl.viewport(0, 0, blm[i].w, blm[i].h); bind(0, s.t); v2('uPx', 0.5 / blm[i].w, 0.5 / blm[i].h); f1('uK', i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    use(P.up); i1('uA', 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (i = 4; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, blm[i - 1].f); gl.viewport(0, 0, blm[i - 1].w, blm[i - 1].h); bind(0, blm[i].t); v2('uPx', 0.5 / blm[i].w, 0.5 / blm[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); use(P.fin); f1('uAa', main ? 0 : 1); v2('uPx', 1 / rw, 1 / rh);
    /* the pane itself, as the lens goes through it: a soft sheen that crosses the picture, tied to the place and not to the clock */
    cz0 = (p - 0.4565) / 0.0105; f1('uGl', Math.pow(Math.max(0, 1 - cz0 * cz0), 2)); f1('uGx', cz0 * 0.9); bind(0, res.t); bind(1, blm[0].t); i1('uA', 0); i1('uB', 1); f1('uT', t); f1('uExp', 2.7); bind(2, T.n); i1('uN', 2); f1('uCl', cl); f1('uCz', cz); v2('uRes', rw, rh); f1('uCalm', step(0.02, 0.05, p) * (1.18 - 0.18 * step(0.262, 0.28, p) * (1 - step(0.92, 0.935, p)))); f1('uTall', tall ? 1 : 0); f1('uBar', BAR); gl.drawArrays(gl.TRIANGLES, 0, 3);
    words(p, t, W0 && W0.s === 3 ? W0.w : null);
  }
  /* The monitor's words have a canvas of their own that keeps one size and is laid over the glass by its four corners, so
     while the page moves nothing is written anew. When it stands still they are written once more at the exact place.
     KG, KT: what stands on the two canvases now */
  var gc = document.createElement('canvas'), gx = gc.getContext('2d'), KG = '', KT = '', gt = 0, gon = false, still = true;
  gc.id = 'story-glass'; gc.setAttribute('aria-hidden', 'true'); uc.parentNode.insertBefore(gc, uc);
  function glassText(ev, t, now) {
    var a = acts(ev), w = glassW(), k = [w, a.map(function (x) { return Math.round(x * 60); }), a[2] > 0 && a[2] < 1 ? Math.floor(t * 3) : Math.floor(t)].join();
    if (k === KG || now - gt < 40 && KG) return; KG = k; gt = now;
    if (gc.width !== w) { gc.width = w; gc.height = Math.round(w * 0.625); gc.style.width = w + 'px'; gc.style.height = gc.height + 'px'; } else gx.clearRect(0, 0, w, gc.height);
    tasks(gx, 0, 0, w, gc.height, ev, Math.floor(t * 3) / 3);
  }
  /* every size and weight of letter the canvases will need is asked for once beforehand, one per call: a new one is what
     takes long. A stand-in for the canvas notes what would be written */
  var LET = null, NO = { measureText: function (s) { return { width: s.length * parseFloat(NO.font.split(' ')[1]) * 0.6 }; }, fillText: function (s) { LET[NO.font] = (LET[NO.font] || '') + s; }, createLinearGradient: function () { return { addColorStop: function () {} }; } };
  ['save', 'restore', 'beginPath', 'rect', 'clip', 'fillRect', 'moveTo', 'lineTo', 'stroke', 'strokeRect', 'arc', 'fill'].forEach(function (k) { NO[k] = function () {}; });
  function warm(last) {
    if (last) { KG = ''; LET = null; glassText(0, 40, 0); return 0; }
    if (!LET) { LET = {}; var w = glassW(), g = zo ? Math.max(780, Math.min(AT[2] - AT[0], (AT[3] - AT[1]) * 1.6)) : 0; [[w, w * 0.625], [768, 480], [g, g * 0.625]].forEach(function (q) { if (q[0]) [0.5, 1].forEach(function (e) { tasks(NO, 0, 0, q[0], q[1], e, 40); }); });
      code(NO, 1, 40, 1, [0, 0]); NO.font = '700 54.00px ' + MONO; NO.fillText('SRV-07'); return 1; }
    var k = Object.keys(LET)[0]; if (!k) return 0; gx.font = k; gx.fillText(LET[k].split('').filter(function (c, i, a) { return a.indexOf(c) === i; }).join(''), 0, 40); delete LET[k]; return 1;
  }
  function glassW() { return Math.min(1600, Math.round((zo ? Math.max(780, W * 0.92) : W * 0.58) * Math.max(UD, 1.5))); }
  function lay4(q, w, h) { /* the plane that takes the canvas's corners to these four places */
    var a = q[0], b = q[1], c = q[2], d = q[3], x1 = b[0] - c[0], x2 = d[0] - c[0], y1 = b[1] - c[1], y2 = d[1] - c[1], sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1], n = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / n, k = (x1 * sy - sx * y1) / n;
    return 'matrix3d(' + [(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1].map(function (v) { return Math.abs(v) < 1e-9 ? 0 : v.toFixed(9); }).join() + ')';
  }
  function wipe() { if (KT) { KT = ''; ui.clearRect(0, 0, W, H); } }
  function words(p, t, w) {
    var a = 0, b = 0, now = performance.now(), sharp = false, k;
    if (w === Room) a = step(0.611, 0.619, p) * (1 - step(S.into - 0.012, S.into + 0.010, p));
    if (p >= S.implant - 0.01 && (w === Implant || w === Room)) b = step(S.implant, S.implant + 0.022, p) * (1 - step(S.rise - 0.006, S.rise + 0.008, p));
    if (a > 0) {
      var q = Room.glass(), ev = clamp((p - S.desk - 0.012) / (S.into - 0.024 - S.desk - 0.012)), sq = Math.abs(q[0][1] - q[1][1]) + Math.abs(q[0][0] - q[3][0]) < 0.6;
      sharp = still && a === 1 && sq;
      if (sharp) { k = [ev, Math.floor(ev > 0.5 && ev < 0.9 ? t * 3 : t), q[0], q[2]].join(); if (k !== KT) { wipe(); KT = k; tasks(ui, q[0][0], q[0][1], q[2][0] - q[0][0], q[2][1] - q[0][1], ev, Math.floor(t * 3) / 3); } else glassText(ev, t, now); }
      else { glassText(ev, t, now); gc.style.transform = lay4(q, gc.width, gc.height); gc.style.opacity = a * ease(up); }
    }
    if ((a > 0 && !sharp) !== gon) { gon = !gon; gc.style.visibility = gon ? 'visible' : 'hidden'; }
    if (b > 0) {
      ev = clamp((p - S.implant) / (0.892 - S.implant)); var f = step(0.62, 0.8, ev), o = Implant.at; k = 'c' + [Math.round(b * 50), Math.round(ev * 300), f > 0 ? Math.round(o[0] * 2) + ',' + Math.round(o[1] * 2) : 0, ev < 1 ? Math.floor(t * 3) : 0].join();
      if (k !== KT && (still || now - gt > 30 || !KT)) { wipe(); KT = k; gt = now; code(ui, ev, Math.floor(t * 3) / 3, b, o); }
    } else if (!sharp) wipe();
  }

  /* ---------- the way in: the picture comes out of the dark, soft at both ends. It moves on with the pictures that are
     really shown, never by more than a small step, so a slow moment makes it longer and does not skip it ---------- */
  var up = 0;
  function rise(ms) { up = Math.min(1, up + ms / 1400); if (up > 0.9999) up = 1; var v = ease(up); cv.style.opacity = v; uc.style.opacity = v; dirty = true; }
  if (!calm) { cv.style.transition = 'none'; rise(0); }

  /* ---------- when to draw ---------- */
  var clock0 = 0, frozen = 0, paused = false, inView = true, running = false, sp = -1, moved = -1e4, last = 0, seen = 0, base = 16.7, prev = 0, dirty = true, cur = -2, lit = false, born = 0, lastP = -1, lastH = -1;
  var bar = sec.querySelector('.progress'), torch = sec.querySelector('.torch');
  try { if (sessionStorage.getItem('pv-motion') === 'paused') paused = true; } catch (e) { /* storage off */ }
  function progress() { if (calm) return 0; var r = sec.getBoundingClientRect(), l = r.height - H; return l > 1 ? clamp(-r.top / l) : 0; }
  function clock(now) { return calm ? 40 : 40 + (paused ? frozen : frozen + (now - clock0) / 1000); }
  function setPaused(v, save) {
    var now = performance.now(); if (v && !paused) frozen += (now - clock0) / 1000; if (!v) clock0 = now;
    paused = v; root.classList.toggle('paused', v); if (btn) btn.setAttribute('aria-pressed', v ? 'true' : 'false'); dirty = true;
    if (save) try { sessionStorage.setItem('pv-motion', v ? 'paused' : 'on'); } catch (e) { /* storage off: not remembered */ }
    if (v) unlight(); start();
  }
  /* the words of the page that follow the scroll: they work with or without a picture */
  function page(p) {
    var ha = 1 - clamp(p / S.hero), st = -1, i; if (ha !== lastH) { lastH = ha; hero.style.opacity = ha; hero.style.visibility = ha <= 0 ? 'hidden' : 'visible'; }
    if (lit && p > S.hero) unlight();
    if (Math.abs(p - lastP) > 0.0005) { lastP = p; if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; } /* on the bar itself: a variable on the stage makes the browser look at every element in it again, each frame */
    for (i = 0; i < 9; i++) if (p >= CH[i]) st = i;
    if (st !== cur) {
      cur = st; steps.forEach(function (s, k) { s.classList.toggle('on', k === st); });
      ticks.forEach(function (a, k) { a.classList.toggle('on', k === st); if (k === st) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
      nexts.forEach(function (a, k) { if (a) a.tabIndex = k === st ? 0 : -1; }); /* only the shown caption's Next chip takes focus */
    }
  }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    var p = progress(), gap = now - prev; prev = now;
    if (sp < 0 || Math.abs(p - sp) > 0.25) { sp = p; dirty = true; }
    if (p !== sp) { sp += (p - sp) * (1 - Math.exp(-Math.min(gap, 60) * 0.009)); if (Math.abs(p - sp) < 0.00005) sp = p; moved = now; dirty = true; }
    page(sp);
    if (!ready) return;
    var st = now - moved > 160, busy = tend(st); if (st !== still) { still = st; dirty = true; win = []; rg = []; }
    /* paused and at rest: nothing to draw. At rest: about 30 frames a second is enough */
    if (paused && !dirty) return;
    if (still && up === 1 && seen > 40 && (rest !== mv || now - moved > 1500) && now - last < 30) return;
    if (now - last < (pace > 1 ? base * 1.5 : 5)) return;
    gap = now - last; last = now; dirty = false; if (refit) fit(); pick(still ? rest : mv); if (up < 1) rise(seen < 2 ? 0 : Math.min(gap, 40));
    /* where the browser allows it, one frame in ten is timed on the graphics card itself */
    var q = tim && !tq && seen % 10 === 5; if (q) { tq = gl.createQuery(); tq.still = still; gl.beginQuery(tim.TIME_ELAPSED_EXT, tq); }
    render(sp, clock(now));
    if (q) gl.endQuery(tim.TIME_ELAPSED_EXT);
    else if (tq && gl.getQueryParameter(tq, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(tim.GPU_DISJOINT_EXT)) { var ms = gl.getQueryParameter(tq, gl.QUERY_RESULT) / 1e6; var g0 = tq.still ? gr : gm; ms = g0 < 0 ? ms : Math.min(ms, g0 * 1.15); if (tq.still) gr = ms; else gm = ms; } /* the best of late: a card at rest runs slowly on purpose */ gl.deleteQuery(tq); tq = null; }
    seen++;
    if (gap < 200 && seen > 12 && !busy && (!still || now - moved > 400)) judge(gap, still);
  }
  function start() { if (running || dead || calm || !inView || document.hidden) return; running = true; prev = performance.now(); requestAnimationFrame(frame); }
  function stop() { running = false; }

  function boot() {
    /* asked for again after a lost context, or they stay off */
    gl.getExtension('EXT_color_buffer_float'); par = gl.getExtension('KHR_parallel_shader_compile'); tim = gl.getExtension('EXT_disjoint_timer_query_webgl2'); tq = null; gm = gr = -1; seen = 0; reset(); hire(progress());
    P = { down: prog(FSV, DOWN), up: prog(FSV, UP), fin: prog(FSV, FIN) }; size();
    var first = null, p = progress(), i; for (i = 0; i < 4; i++) if (inside(ALL[i], p)) first = ALL[i];
    /* how often this screen draws by itself, before the picture costs anything: the measure for "too slow" */
    var t0 = 0, tn = 0; requestAnimationFrame(function pace(n) { if (t0) base = (n - t0) / ++tn; else t0 = n; if (tn < 20 && !ready) requestAnimationFrame(pace); });
    (function wait() {
      if (dead) return;
      if (!T.n) { if (need('n')) { setTimeout(wait, 8); return; } noise(); }
      var t1 = performance.now(), more = !done(['down', 'up', 'fin']); while (!more && work(first, true)) more = first.s !== 2 || first.wait || performance.now() - t1 > 12; if (more) { setTimeout(wait, 8); return; }
      if (check(['down', 'up', 'fin'])) return;
      ready = true; size(); born = performance.now(); if (!clock0) clock0 = born; sp = progress(); render(sp, clock(born)); dirty = true; root.classList.add('ready');
      start();
    })();
  }

  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; ready = false; stop(); up = 0; rise(0); root.classList.remove('ready'); });
  cv.addEventListener('webglcontextrestored', function () { dead = false; boot(); start(); });

  /* the light over the first screen follows the pointer while the story is at the top (mouse and trackpad only) */
  function unlight() { if (lit) { lit = false; stage.classList.remove('lit'); } }
  if (!calm && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', function (e) {
      if (paused || sp > S.hero) return; var r = stage.getBoundingClientRect();
      torch.style.setProperty('--tx', Math.round(e.clientX - r.left) + 'px'); torch.style.setProperty('--ty', Math.round(e.clientY - r.top) + 'px');
      if (!lit) { lit = true; stage.classList.add('lit'); }
    });
    stage.addEventListener('pointerleave', unlight);
  }
  if (btn) btn.addEventListener('click', function () { setPaused(!paused, true); });
  window.addEventListener('resize', function () { if (ready) { size(); dirty = true; if (calm) render(0, 40); } });

  /* chapter links (#s1..#s9: the rail, the Next chips, a shared link): scroll to that chapter's place in the story.
     Smooth, unless motion is paused or the page is just opening. In the calm list the links are plain anchors. */
  function chapter(h) { var m = /^#s([1-9])$/.exec(h || ''); return m ? +m[1] - 1 : -1; }
  function go(i, smooth) {
    var r = sec.getBoundingClientRect(), y = Math.round(window.pageYOffset + r.top + REST[i] * (r.height - cv.getBoundingClientRect().height));
    if (smooth && !paused) { window.scrollTo({ top: y, behavior: 'smooth' }); return; }
    root.style.scrollBehavior = 'auto'; window.scrollTo(0, y); root.style.scrollBehavior = '';
  }
  root.classList.toggle('paused', paused); if (btn) btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
  if (!calm) {
    /* the chapters keep their ids for the calm list; in the scroll story they come off, so the browser's own jump to a
       fragment does not fight the story's scroll */
    steps.forEach(function (s) { s.removeAttribute('id'); });
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a[href^="#s"]') : null, i = a ? chapter(a.getAttribute('href')) : -1; if (i < 0) return;
      e.preventDefault(); if (location.hash !== a.getAttribute('href')) history.pushState(null, '', a.getAttribute('href'));
      go(i, true); steps[i].focus({ preventScroll: true }); /* screen readers land on the chapter's caption */
    });
    window.addEventListener('hashchange', function () { var i = chapter(location.hash); if (i >= 0) go(i, true); });
    if (chapter(location.hash) >= 0) { go(chapter(location.hash), false); window.addEventListener('load', function () { var i = chapter(location.hash); if (i >= 0) go(i, false); }); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; if (inView) { dirty = true; start(); } else stop(); }).observe(sec);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else { win = []; rg = []; dirty = true; start(); } });
  }
  boot(); start();
})();
