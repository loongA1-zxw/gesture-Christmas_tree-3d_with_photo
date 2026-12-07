/**
 * 树身：装饰物（方块 / 球 / 爱心 / 拐杖糖）、顶端的星星、悬浮粉金尘。
 *
 * 这一版针对「浪漫粉色梦幻圣诞树」做了装饰升级：
 * - 树体从深绿改成由 config.js 控制的粉紫树体
 * - 装饰偏玫瑰金 / 樱花粉
 * - 新增爱心装饰
 * - 星星与金尘更柔和、更适合闺蜜/礼物风格
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture } from './utils.js';

let star = null;

export function createTree() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.5, 32, 32),
        box: new THREE.BoxGeometry(0.55, 0.55, 0.55),
        cane: new THREE.TubeGeometry(caneCurve, 16, 0.08, 8, false),
        heart: createHeartGeometry(),
    };

    const mat = {
        roseGold: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.champagneGold,
            metalness: 0.95,
            roughness: 0.18,
            envMapIntensity: 2.0,
            emissive: 0x4a2433,
            emissiveIntensity: 0.25,
        }),
        treePink: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.deepGreen,
            metalness: 0.18,
            roughness: 0.72,
            emissive: 0x1d0b17,
            emissiveIntensity: 0.18,
        }),
        blossomPink: new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.accentRed,
            metalness: 0.25,
            roughness: 0.18,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            emissive: 0x4a1027,
            emissiveIntensity: 0.2,
        }),
        pearlPink: new THREE.MeshPhysicalMaterial({
            color: 0xffd8ea,
            metalness: 0.15,
            roughness: 0.1,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            emissive: 0x4a2433,
            emissiveIntensity: 0.08,
        }),
        heart: new THREE.MeshPhysicalMaterial({
            color: 0xff7fad,
            metalness: 0.2,
            roughness: 0.22,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            emissive: 0x5a1230,
            emissiveIntensity: 0.28,
        }),
        cane: new THREE.MeshStandardMaterial({
            map: createCaneTexture(),
            roughness: 0.4,
        }),
    };

    // 每种装饰物的出现权重，加起来是 1
    const kinds = [
        { type: 'TREE_BOX',      geo: geo.box,    mat: mat.treePink,  weight: 0.28, minScale: 0.38, maxScale: 0.72 },
        { type: 'ROSE_BOX',      geo: geo.box,    mat: mat.roseGold,  weight: 0.20, minScale: 0.38, maxScale: 0.68 },
        { type: 'ROSE_SPHERE',   geo: geo.sphere, mat: mat.roseGold,  weight: 0.14, minScale: 0.36, maxScale: 0.62 },
        { type: 'PEARL_SPHERE',  geo: geo.sphere, mat: mat.pearlPink, weight: 0.14, minScale: 0.34, maxScale: 0.60 },
        { type: 'BLOSSOM',       geo: geo.sphere, mat: mat.blossomPink, weight: 0.10, minScale: 0.30, maxScale: 0.55 },
        { type: 'HEART',         geo: geo.heart,  mat: mat.heart,     weight: 0.10, minScale: 0.24, maxScale: 0.46 },
        { type: 'CANE',          geo: geo.cane,   mat: mat.cane,      weight: 0.04, minScale: 0.42, maxScale: 0.66 },
    ];

    // InstancedMesh 的容量必须提前确定，所以先掷骰子决定每种各有几个
    const assignments = rollKinds(kinds, CONFIG.particles.count);

    kinds.forEach((kind, k) => {
        const total = assignments[k];
        if (!total) return;

        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);

        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();

            const scale = kind.minScale + Math.random() * (kind.maxScale - kind.minScale);
            holder.scale.setScalar(scale);

            holder.rotation.set(
                Math.random() * 6,
                Math.random() * 6,
                Math.random() * 6
            );

            particleSystem.push(
                new Particle(holder, kind.type, false, { mesh: instanced, index: i })
            );
        }
    });

    star = createStar();
    mainGroup.add(star);
}

/** 按权重把 total 个名额分配给各种装饰物。 */
function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);

    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }

    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // 粒子散开后会远超初始包围球，交给 GPU 画就好，不值得每帧重算
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 让星星始终正对镜头。
 */
export function updateStar() {
    if (!star) return;

    star.lookAt(camera.position);

    // 轻微呼吸感
    star.material.emissiveIntensity = 1.0 + 0.32 * Math.sin(clock.elapsedTime * 1.8);
}

function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.5;
    const innerRadius = 0.7;

    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.4,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: 0xffc9dc,
        emissive: 0xff8bb6,
        emissiveIntensity: 1.0,
        metalness: 0.85,
        roughness: 0.08,
    });

    const star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.2, 0);
    return star;
}

/** 新增爱心装饰的几何体。 */
function createHeartGeometry() {
    const shape = new THREE.Shape();

    shape.moveTo(0, 0.35);
    shape.bezierCurveTo(0, 0.62, -0.45, 0.92, -0.85, 0.62);
    shape.bezierCurveTo(-1.20, 0.34, -1.12, -0.18, -0.72, -0.52);
    shape.lineTo(0, -1.10);
    shape.lineTo(0.72, -0.52);
    shape.bezierCurveTo(1.12, -0.18, 1.20, 0.34, 0.85, 0.62);
    shape.bezierCurveTo(0.45, 0.92, 0, 0.62, 0, 0.35);

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 2,
    });

    geometry.center();
    return geometry;
}

/** 悬浮的粉金尘，只在「散开」状态下可见。 */
export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.08, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffcfe4,
        transparent: true,
        opacity: 0.82,
    });

    const instanced = makeInstancedMesh(geometry, material, count);

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}
