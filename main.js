import * as THREE from 'three';

class DroneTextSimulator {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.drones = [];
        this.currentPaths = [];
        this.animationId = null;
        this.font = null;
        
        this.init();
        this.loadFont();
        this.setupEventListeners();
    }

    init() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a2e);
        this.scene.fog = new THREE.Fog(0x1a1a2e, 100, 1000);

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            2000
        );
        this.camera.position.set(0, 50, 150);
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(50, 100, 50);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);

        // Ground
        const groundGeometry = new THREE.PlaneGeometry(1000, 1000);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x0f0f1e,
            roughness: 0.8,
            metalness: 0.2
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -10;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Grid helper
        const gridHelper = new THREE.GridHelper(1000, 50, 0x444444, 0x222222);
        gridHelper.position.y = -9.9;
        this.scene.add(gridHelper);

        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    loadFont() {
        // Canvas를 사용하여 한국어 텍스트를 경로로 변환
        this.font = true; // 플래그만 설정
        const initialText = document.getElementById('text-input').value;
        if (initialText) {
            this.createTextPath(initialText);
        }
    }

    createTextPath(text) {
        if (!text) return;

        // 기존 드론 제거
        this.clearDrones();

        // Canvas를 사용하여 텍스트를 경로로 변환
        const pathPoints = this.textToPathPoints(text);

        if (pathPoints.length === 0) {
            console.warn('경로 포인트를 생성할 수 없습니다.');
            return;
        }

        // 드론 개수 결정 (경로 포인트 수에 비례, 최소 20개, 최대 100개)
        const droneCount = Math.min(Math.max(Math.floor(pathPoints.length * 0.8), 20), 100);
        
        // 드론 생성 및 배치
        this.distributeDronesAlongPath(pathPoints, droneCount);
        
        // 경로 시각화 (디버깅용, 선택사항)
        this.visualizePath(pathPoints);
    }

    textToPathPoints(text) {
        // Canvas를 사용하여 텍스트를 경로로 변환
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Canvas 크기 설정
        canvas.width = 800;
        canvas.height = 200;
        
        // 텍스트 스타일 설정
        const fontSize = 80;
        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 텍스트 그리기
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);
        
        // 이미지 데이터 추출
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // 픽셀에서 경로 포인트 추출
        const pathPoints = [];
        const step = 3; // 샘플링 간격 (작을수록 더 많은 포인트)
        const threshold = 128; // 알파 값 임계값
        
        for (let y = 0; y < canvas.height; y += step) {
            for (let x = 0; x < canvas.width; x += step) {
                const index = (y * canvas.width + x) * 4;
                const alpha = data[index + 3];
                
                if (alpha > threshold) {
                    // Canvas 좌표를 3D 좌표로 변환
                    const worldX = (x - canvas.width / 2) * 0.3;
                    const worldY = (canvas.height / 2 - y) * 0.3 + 30; // 높이 조정
                    const worldZ = 0;
                    
                    pathPoints.push(new THREE.Vector3(worldX, worldY, worldZ));
                }
            }
        }

        // 경로 포인트가 너무 적으면 더 세밀하게 샘플링
        if (pathPoints.length < 50) {
            return this.textToPathPointsDetailed(text);
        }

        // 경로 포인트 정렬 및 최적화
        return this.optimizePathPoints(pathPoints);
    }

    textToPathPointsDetailed(text) {
        // 더 세밀한 샘플링
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = 1200;
        canvas.height = 300;
        
        const fontSize = 120;
        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        const pathPoints = [];
        const step = 2; // 더 작은 간격
        
        for (let y = 0; y < canvas.height; y += step) {
            for (let x = 0; x < canvas.width; x += step) {
                const index = (y * canvas.width + x) * 4;
                const alpha = data[index + 3];
                
                if (alpha > 100) {
                    const worldX = (x - canvas.width / 2) * 0.25;
                    const worldY = (canvas.height / 2 - y) * 0.25 + 30;
                    const worldZ = 0;
                    
                    pathPoints.push(new THREE.Vector3(worldX, worldY, worldZ));
                }
            }
        }

        return this.optimizePathPoints(pathPoints);
    }

    optimizePathPoints(points) {
        if (points.length === 0) return [];

        // 너무 가까운 포인트 제거
        const optimized = [points[0]];
        const minDistance = 1.5;

        for (let i = 1; i < points.length; i++) {
            const lastPoint = optimized[optimized.length - 1];
            const distance = lastPoint.distanceTo(points[i]);
            
            if (distance >= minDistance) {
                optimized.push(points[i]);
            }
        }

        // 경로를 따라 정렬 (가장 가까운 포인트 순서로)
        const sorted = [optimized[0]];
        const remaining = [...optimized.slice(1)];

        while (remaining.length > 0) {
            let closestIndex = 0;
            let closestDistance = sorted[sorted.length - 1].distanceTo(remaining[0]);

            for (let i = 1; i < remaining.length; i++) {
                const distance = sorted[sorted.length - 1].distanceTo(remaining[i]);
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestIndex = i;
                }
            }

            sorted.push(remaining.splice(closestIndex, 1)[0]);
        }

        return sorted;
    }


    distributeDronesAlongPath(pathPoints, droneCount) {
        if (pathPoints.length === 0) return;

        // 기존 드론이 있으면 재배치, 없으면 새로 생성
        const needsNewDrones = this.drones.length === 0 || 
                               Math.abs(this.drones.length - droneCount) > 5;

        if (needsNewDrones) {
            // 기존 드론 제거
            this.clearDrones();
            
            // 새로운 드론 생성
            const drones = [];
            for (let i = 0; i < droneCount; i++) {
                const t = i / (droneCount - 1);
                const index = Math.floor(t * (pathPoints.length - 1));
                const nextIndex = Math.min(index + 1, pathPoints.length - 1);
                const localT = (t * (pathPoints.length - 1)) - index;
                
                const position = new THREE.Vector3().lerpVectors(
                    pathPoints[index],
                    pathPoints[nextIndex],
                    localT
                );

                const drone = this.createDrone(position);
                drone.targetPosition = position.clone();
                drone.currentPosition = position.clone();
                drone.originalIndex = i;
                drones.push(drone);
            }
            this.drones = drones;
        } else {
            // 기존 드론의 목표 위치만 업데이트
            for (let i = 0; i < this.drones.length; i++) {
                const t = i / (this.drones.length - 1);
                const index = Math.floor(t * (pathPoints.length - 1));
                const nextIndex = Math.min(index + 1, pathPoints.length - 1);
                const localT = (t * (pathPoints.length - 1)) - index;
                
                const newTarget = new THREE.Vector3().lerpVectors(
                    pathPoints[index],
                    pathPoints[nextIndex],
                    localT
                );
                
                this.drones[i].targetPosition.copy(newTarget);
            }
        }

        document.getElementById('drone-count').textContent = this.drones.length;
    }

    createDrone(position) {
        // 드론 메시 생성
        const group = new THREE.Group();

        // 드론 본체
        const bodyGeometry = new THREE.BoxGeometry(2, 1, 2);
        const bodyMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x00ff00,
            emissive: 0x004400,
            metalness: 0.8,
            roughness: 0.2
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.castShadow = true;
        group.add(body);

        // 프로펠러 4개
        const propellerGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 8);
        const propellerMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x888888,
            metalness: 0.9,
            roughness: 0.1
        });

        const offsets = [
            { x: 1, z: 1 },
            { x: -1, z: 1 },
            { x: 1, z: -1 },
            { x: -1, z: -1 }
        ];

        offsets.forEach(offset => {
            const propeller = new THREE.Mesh(propellerGeometry, propellerMaterial);
            propeller.position.set(offset.x, 0.6, offset.z);
            propeller.rotation.x = Math.PI / 2;
            group.add(propeller);
        });

        // LED 조명
        const lightGeometry = new THREE.SphereGeometry(0.2, 8, 8);
        const lightMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x00ffff,
            emissive: 0x00ffff,
            emissiveIntensity: 2
        });
        const light = new THREE.Mesh(lightGeometry, lightMaterial);
        light.position.set(0, 0.7, 0);
        group.add(light);

        group.position.copy(position);
        this.scene.add(group);

        return {
            mesh: group,
            targetPosition: position.clone(),
            currentPosition: position.clone(),
            velocity: new THREE.Vector3(0, 0, 0),
            rotation: 0,
            originalIndex: 0
        };
    }

    visualizePath(pathPoints) {
        // 기존 경로 시각화 제거
        this.scene.children = this.scene.children.filter(child => 
            child.userData.isPathVisualization !== true
        );

        if (pathPoints.length < 2) return;

        // 경로 라인 생성
        const geometry = new THREE.BufferGeometry().setFromPoints(pathPoints);
        const material = new THREE.LineBasicMaterial({ 
            color: 0xff00ff, 
            opacity: 0.3,
            transparent: true
        });
        const line = new THREE.Line(geometry, material);
        line.userData.isPathVisualization = true;
        this.scene.add(line);
    }

    clearDrones() {
        this.drones.forEach(drone => {
            this.scene.remove(drone.mesh);
            drone.mesh.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        });
        this.drones = [];
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());

        // 드론 애니메이션
        this.drones.forEach((drone, index) => {
            // 목표 위치로 부드럽게 이동
            const direction = new THREE.Vector3()
                .subVectors(drone.targetPosition, drone.currentPosition);
            
            const distance = direction.length();
            const maxSpeed = 3;
            const arrivalRadius = 0.5;

            if (distance > arrivalRadius) {
                // 목표 방향으로 가속
                direction.normalize();
                const speed = Math.min(distance * 0.15, maxSpeed);
                drone.velocity.lerp(direction.multiplyScalar(speed), 0.2);
            } else {
                // 목표에 도착했으면 속도 감소
                drone.velocity.multiplyScalar(0.85);
            }

            // 위치 업데이트
            drone.currentPosition.add(drone.velocity.clone().multiplyScalar(0.1));
            drone.mesh.position.copy(drone.currentPosition);

            // 목표를 향한 회전
            if (distance > 0.1) {
                const targetRotation = Math.atan2(direction.x, direction.z);
                drone.rotation = THREE.MathUtils.lerp(drone.rotation, targetRotation, 0.1);
            }
            drone.mesh.rotation.y = drone.rotation;

            // 약간의 흔들림 효과 (더 자연스러운 느낌)
            const time = Date.now() * 0.001;
            drone.mesh.rotation.x = Math.sin(time * 2 + index) * 0.05;
            drone.mesh.rotation.z = Math.cos(time * 1.5 + index) * 0.05;

            // 프로펠러 회전
            drone.mesh.children.forEach((child, i) => {
                if (i > 0 && i <= 4) { // 프로펠러들
                    child.rotation.z += 0.5;
                }
            });

            // LED 조명 깜빡임
            if (drone.mesh.children[5]) { // LED 조명
                const intensity = 1 + Math.sin(time * 3 + index) * 0.3;
                drone.mesh.children[5].material.emissiveIntensity = intensity;
            }
        });

        // 카메라 애니메이션 (약간의 움직임)
        const time = Date.now() * 0.0005;
        this.camera.position.x = Math.sin(time * 0.5) * 40;
        this.camera.position.y = 50 + Math.sin(time * 0.3) * 10;
        this.camera.position.z = 150 + Math.cos(time * 0.3) * 25;
        this.camera.lookAt(0, 30, 0);

        this.renderer.render(this.scene, this.camera);
    }

    updateText(newText) {
        this.createTextPath(newText);
        
        // 애니메이션 시작
        if (!this.animationId) {
            this.animate();
        }
    }

    setupEventListeners() {
        const textInput = document.getElementById('text-input');
        const submitBtn = document.getElementById('submit-btn');

        submitBtn.addEventListener('click', () => {
            const text = textInput.value.trim();
            if (text) {
                this.updateText(text);
            }
        });

        textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const text = textInput.value.trim();
                if (text) {
                    this.updateText(text);
                }
            }
        });
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}

// 초기화
const simulator = new DroneTextSimulator();
simulator.animate();
