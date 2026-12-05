
const canvas = document.getElementById("canvas");
const gl = canvas.getContext("webgl");

if (gl == null) {
    alert("WebGL not supported");
}
gl.clearColor(1.0, 1.0, 1.0, 1.0);

gl.clear(gl.COLOR_BUFFER_BIT);

//      SHADERS
var vshader_point_sphere = `
    attribute vec4 position;
    attribute float size;
    uniform float rotation;
    varying float v_depth;
    void main() {
    float c = cos(rotation);
    float s = sin(rotation);
     vec4 pos = vec4(position.x * c + position.z *s,position.y,position.z * c - position.x * s, 1.0);
      v_depth = (pos.z+1.0)/(2.0*0.9);
      gl_Position = pos;
      gl_PointSize = size;
    }`;
var fshader =`
    precision mediump float;
    uniform vec3 color;
    varying float v_depth;
    void main() {
       gl_FragColor = vec4(color + vec3(1.0-v_depth, 1.0-v_depth,01.0-v_depth), 1.0);
    }`;
var vshader_click =
    'attribute vec3 position;' +
    'void main() {' +
    '   gl_Position = vec4(position, 1.0);' +
    '   gl_PointSize = 10.0;' +
    '}';
var fshader_click =
    'precision mediump float;'  +
    'void main() {' +
    '   gl_FragColor = vec4(1.0,1.0,1.0, 1.0);' +
    '}';
var program = compileShader(gl, vshader_point_sphere, fshader);
var click_program = compileShader(gl, vshader_click, fshader_click);


// Clear the canvas
gl.clear(gl.COLOR_BUFFER_BIT);
const SPHERE_RADIUS = 0.9;
const BIG_POINTS_N = 10;
const BIG_POINTS_RADIUS = 0.3;

const SMALL_POINTS_N = 3000;
const SMALL_POINTS_RADIUS = 0.3;

const big_points = new Float32Array((BIG_POINTS_N + SMALL_POINTS_N) * 3);

//      BUFFER POINTS SPHERE
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
var big_count = 0;
for (var attempt = 0; (attempt < BIG_POINTS_N * 2) || (big_count < BIG_POINTS_N) ; attempt++) {
    let can_spawn = true;
    var a = Math.acos(2 * Math.random() - 1);
    var b = Math.random() * 2 * Math.PI;
    var r = SPHERE_RADIUS;//Math.random() * 0.5;

    var [x, y, z] = sphereToXyz(a, b, r);
    for (var j = 0; j < big_count; j++) {
        if ((big_points[j * 3] - x) ** 2 + (big_points[j * 3 + 1] - y) ** 2 + (big_points[j * 3 + 2] - z) ** 2 < BIG_POINTS_RADIUS**2 * 4) {
            can_spawn = false;
        }
    }
    if (can_spawn) {
        big_points[big_count * 3] = x;
        big_points[big_count * 3 + 1] = y;
        big_points[big_count * 3 + 2] = z;
        big_count++;
        console.log("Point ", big_count, " : ", x, y, z);
    }
}
var small_count = 0;
for (var attempt = small_count; attempt < SMALL_POINTS_N; attempt++) {
    let can_spawn = true;
    var a = Math.acos(2 * Math.random() - 1);
    var b = Math.random() * 2 * Math.PI;
    var r = SPHERE_RADIUS;

    var [x, y, z] = sphereToXyz(a, b, r);
    for (var j = 0; j < big_count; j++) {
        if ((big_points[j * 3] - x) ** 2 + (big_points[j * 3 + 1] - y) ** 2 + (big_points[j * 3 + 2] - z) ** 2 < BIG_POINTS_RADIUS**2) {
            can_spawn = false;
        }
        //console.log("compared with point" + j)
    }
    if (can_spawn) {
        big_points[(big_count + small_count) * 3] = x;
        big_points[(big_count + small_count) * 3 + 1] = y;
        big_points[(big_count + small_count) * 3 + 2] = z;
        small_count++;
        console.log("Point ", small_count, " : ", x, y, z);
    }
}

gl.bufferData(gl.ARRAY_BUFFER, big_points, gl.STATIC_DRAW);

const position_ptr = gl.getAttribLocation(program, "position");
gl.enableVertexAttribArray(position_ptr);
gl.vertexAttribPointer(position_ptr, 3, gl.FLOAT, false, 0, 0);

const rotation_ptr = gl.getUniformLocation(program, "rotation");

var size = gl.getAttribLocation(program, "size");
gl.vertexAttrib1f(size, 2.0);

var color_ptr = gl.getUniformLocation(program, "color");


//BUFFER POINT SOURIE
const bufferClick = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, bufferClick);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0.0, 0.0, 0.0, 0.0]), gl.STATIC_DRAW);

var pos_click = gl.getAttribLocation(click_program, "position");
gl.vertexAttrib4f(pos_click, 0.0, 0.0, 0.0, 1.0);


startTime = Date.now();
let TimeDelta = 0;
const base_speed = 2 * Math.PI / 50000

let mouse = { x: 0, y: 0, w:0, down: false };
let ressort = { x: 0, y: 0, k_mass: 0.1, velocity: { x: 0, y: 0 }, drag: 0.1 };
let ressort_rot = { w: 0, k_inert: 0.1, velocity: 0, drag: 0.1 };
let sphere_rot = 0;
canvas.addEventListener("mousedown", function (event) {
    [mouse.x, mouse.y] = mouseToClipSpace(event.clientX, event.clientY);
    ressort.x = mouse.x;
    ressort.y = mouse.y;
    mouse.w = Math.acos(mouse.x);
    ressort_rot.w = mouse.w;
    mouse.down = true;
    //console.log("Mouse click at: ", mouse.x, mouse.y);
    //console.log("Pos rot : ", ressort_rot.w / Math.PI);
});

canvas.addEventListener("mouseup", function (event) {
    mouse.down = false;
    //console.log("Mouse released at: ", mouse.x, mouse.y);
});
canvas.addEventListener("mousemove", function (event) {
    if (mouse.down) {
        [mouse.x, mouse.y] = mouseToClipSpace(event.clientX, event.clientY);
        mouse.w = Math.acos(mouse.x);
        //console.log("Mouse moved to: ", mouse.x, mouse.y, mouse.down);
    }
});

startTime = Date.now();
TimeDelta = 0;


requestAnimationFrame(loop);

function loop() {

    ressort.velocity.x += (mouse.x - ressort.x) * ressort.k_mass - ressort.velocity.x * ressort.drag;
    ressort.velocity.y += (mouse.y - ressort.y) * ressort.k_mass - ressort.velocity.y * ressort.drag;
    ressort.x += ressort.velocity.x;
    ressort.y += ressort.velocity.y;
    if (mouse.down) {
        ressort_rot.velocity += (mouse.w - ressort_rot.w) * ressort_rot.k_inert - ressort_rot.velocity * ressort_rot.drag;
        sphere_rot += ressort_rot.velocity;
        ressort_rot.w += ressort_rot.velocity;
    } else {
        ressort_rot.velocity += - ressort_rot.velocity * ressort_rot.drag;
        sphere_rot += ressort_rot.velocity;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(position_ptr, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(position_ptr);
    TimeDelta = Date.now() - startTime;
    gl.uniform1f(rotation_ptr, sphere_rot + base_speed*TimeDelta);
    // Draw points
    gl.uniform3f(color_ptr, 0.0, 0.0, 1.0);
    gl.vertexAttrib1f(size, 5.0);
    //gl.drawArrays(gl.POINTS, 0, big_count);
    gl.uniform3f(color_ptr, 0.0, 0.0, 0.0);
    gl.vertexAttrib1f(size, 2.0);
    gl.drawArrays(gl.POINTS, big_count , small_count);
    //if (mouse.down) {
    /*gl.useProgram(click_program);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufferClick);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([ressort.x, ressort.y, 0.0, 0. 0]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(pos_click, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(pos_click);

    gl.drawArrays(gl.POINTS, 0, 1);*/
    //};
    requestAnimationFrame(loop);
}

function mouseToClipSpace(x, y) {
    var rect = canvas.getBoundingClientRect();
    var clipX = (x - rect.left) / rect.width * 2 - 1;
    var clipY = 1 - (y - rect.top) / rect.height * 2;
    return [clipX, clipY];
}
function sphereToXyz(a, b, r) {
    var x = r * Math.sin(a) * Math.cos(b);
    var y = r * Math.sin(a) * Math.sin(b);
    var z = r * Math.cos(a);
    return [x, y, z];
}
function rotationMatrix(x, y, theta) {
    var x = x * Math.cos(theta) + y * Math.sin(theta);
    var y = -x * Math.sin(theta) + y * Math.cos(theta);
    return [x, y];
}

function compileShader(gl, vshader, fshader) {
    var vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vshader);
    gl.compileShader(vs);

    var fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fshader);
    gl.compileShader(fs);

    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        console.error((type===gl.VERTEX_SHADER ? 'VERTEX' : 'FRAGMENT') + ' shader error:\n' + gl.getShaderInfoLog(sh) + '\n--- source ---\n' + src);
    }
    var program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    // Log compilation errors, if any
    console.log('vertex shader:', gl.getShaderInfoLog(vs) || 'OK');
    console.log('fragment shader:', gl.getShaderInfoLog(fs) || 'OK');
    console.log('program:', gl.getProgramInfoLog(program) || 'OK');
    return program;
}

