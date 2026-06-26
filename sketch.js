let player;
let zombies = [];
let bullets = [];
let particles = [];
let items = []; 
let score = 0;
let gameOver = false;
let zombieSpawnTimer = 0;
let zombieSpawnRate = 45; 

let currentLevel = 1;
let levelKills = 0;      
let killsNeeded = 10;     
let difficultyLabel = "STAGE 1 - EASY";
let bossSpawned = false;  

let startTime;
let elapsedTime = 0;

let fireTimer = 0;
let baseFireRate = 8; 
let fireRateLevel = 1; 
let shotLevel = 1;     

let uiContainer;

// 💥 六面場景貼圖變數
let groundImage;
let skyImage;
let wallImage; // 前
let backImage; // 後
let leftImage; // 左
let rightImage;// 右

// 💥 敵方貼圖變數
let enemyImage;
let bossImage;

let bgMusic; 

// 定義全域巨大戰場尺寸變數 (2400x2400)
let arenaSize = 2400;
let halfArena = 1200; // 邊界半徑

function preload() {
  // 載入所有六面貼圖
  groundImage = loadImage('ground.png');
  skyImage = loadImage('sky.png');
  wallImage = loadImage('wall.png');
  backImage = loadImage('back.png');
  leftImage = loadImage('left.png');
  rightImage = loadImage('right.png');
  
  // 💥 載入敵人與 BOSS 貼圖
  enemyImage = loadImage('enemy.png');
  bossImage = loadImage('boss.png');
  
  soundFormats('mp3');                    
  bgMusic = loadSound('background.mp3'); 
}

function setup() {
  let mainContainer = createDiv('');
  mainContainer.style('position', 'relative');
  mainContainer.style('width', '800px');
  mainContainer.style('height', '600px');
  mainContainer.style('margin', '0 auto');

  let canvas = createCanvas(800, 600, WEBGL);
  canvas.parent(mainContainer);
  canvas.style('position', 'absolute');
  canvas.style('top', '0');
  canvas.style('left', '0');
  canvas.style('z-index', '1'); 
  
  canvas.mousePressed(() => {
    if (!gameOver) requestPointerLock();
  });
  
  player = new Player3D();
  startTime = millis();
  
  uiContainer = createDiv('');
  uiContainer.parent(mainContainer);
  uiContainer.style('position', 'absolute');
  uiContainer.style('top', '0');
  uiContainer.style('left', '0');
  uiContainer.style('width', '800px');
  uiContainer.style('height', '600px');
  uiContainer.style('z-index', '9999'); 
  uiContainer.style('font-family', 'sans-serif');
  uiContainer.style('box-sizing', 'border-box');
  uiContainer.style('padding', '15px');
  uiContainer.style('pointer-events', 'none'); 

  bgMusic.setVolume(0.2); 
  bgMusic.loop();
}

function draw() {
  background(10, 12, 18); 

  let camX = player.x;
  let camY = -30; 
  let camZ = player.y;

  let targetX = camX + cos(player.angle);
  let targetY = camY + tangentPitch(); 
  let targetZ = camZ + sin(player.angle);

  camera(camX, camY, camZ, targetX, targetY, targetZ, 0, 1, 0);

  // 調整光照強度
  ambientLight(90, 90, 95); 
  directionalLight(130, 125, 115, cos(player.angle), 0.4, sin(player.angle)); 
  pointLight(255, 250, 220, player.x, -20, player.y); 

  // 渲染六面環境與能量結界牆
  draw3DPanoramicBackground();

  if (!gameOver) {
    elapsedTime = ((millis() - startTime) / 1000).toFixed(1);
    updateInfiniteProgression();

    player.updateRotation(movedX, movedY);
    player.move();
    player.draw();

    fireTimer++;
    let currentFireRate = max(3, baseFireRate - (fireRateLevel - 1) * 2); 
    if (mouseIsPressed && fireTimer >= currentFireRate) {
      if (shotLevel === 1) {
        bullets.push(new Bullet3D(player.x, player.y, player.angle));
      } else if (shotLevel === 2) {
        let sideX = cos(player.angle + HALF_PI) * 10;
        let sideY = sin(player.angle + HALF_PI) * 10;
        bullets.push(new Bullet3D(player.x + sideX, player.y + sideY, player.angle));
        bullets.push(new Bullet3D(player.x - sideX, player.y - sideY, player.angle));
      } else {
        bullets.push(new Bullet3D(player.x, player.y, player.angle));
        bullets.push(new Bullet3D(player.x, player.y, player.angle - 0.2));
        bullets.push(new Bullet3D(player.x, player.y, player.angle + 0.2));
      }
      fireTimer = 0; 
    }

    zombieSpawnTimer++;
    if (zombieSpawnTimer >= zombieSpawnRate) {
      zombies.push(new Zombie3D(false, currentLevel)); 
      zombieSpawnTimer = 0;
    }

    if (frameCount % 300 === 0 && random() < 0.6) {
      let types = ["HEAL", "FIRE_RATE_UP", "MULTI_SHOT"];
      let chosenType = random(types);
      items.push(new Item3D(random(-halfArena + 100, halfArena - 100), random(-halfArena + 100, halfArena - 100), chosenType));
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      bullets[i].update();
      bullets[i].draw();
      if (bullets[i].isOffscreen()) bullets.splice(i, 1);
    }

    let currentDamage = 10 + floor(score / 200);

    for (let i = 0; i < zombies.length; i++) {
      zombies[i].update(player.x, player.y);
      zombies[i].draw();
    }

    for (let i = items.length - 1; i >= 0; i--) {
      items[i].draw();
      if (items[i].collidesWith(player.x, player.y, player.size)) {
        triggerBuff(items[i].type);
        items.splice(i, 1);
      }
    }

    for (let i = zombies.length - 1; i >= 0; i--) {
      if (zombies[i].collidesWith(player.x, player.y, player.size)) {
        player.hp -= zombies[i].isBoss ? (30 + floor(currentLevel * 1.5)) : 15; 
        createExplosion(player.x, player.y, 10, color(46, 204, 113), player.angle + PI, 3);
        if (zombies[i].isBoss) bossSpawned = false; 
        zombies.splice(i, 1);
        if (player.hp <= 0) { player.hp = 0; gameOver = true; exitPointerLock(); }
      }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      let bulletHit = false;

      for (let j = zombies.length - 1; j >= 0; j--) {
        if (zombies[j].hitBy(bullets[i])) {
          let bulletAngle = bullets[i].angle;
          zombies[j].hp -= currentDamage;
          bulletHit = true;

          if (zombies[j].isBoss) {
            createExplosion(zombies[j].x, zombies[j].y, 5, color(254, 202, 87), bulletAngle, 5);
            if (zombies[j].hp <= 0) {
              createExplosion(zombies[j].x, zombies[j].y, 90, color(155, 89, 182), bulletAngle, 8); 
              createExplosion(zombies[j].x, zombies[j].y, 60, color(241, 196, 15), bulletAngle, 12); 
              zombies.splice(j, 1);
              score += 1000 * (currentLevel / 3);
              levelKills++;
              bossSpawned = false;
            }
          } else {
            if (zombies[j].hp <= 0) {
              let bloodColor = random() > 0.5 ? color(231, 76, 60) : color(192, 41, 43);
              createExplosion(zombies[j].x, zombies[j].y, 20, bloodColor, bulletAngle, 6); 
              zombies.splice(j, 1);
              score += 10;
              if (currentLevel % 3 !== 0) levelKills++;
            } else {
              createExplosion(zombies[j].x, zombies[j].y, 3, color(231, 76, 60), bulletAngle, 3);
            }
          }
          break; 
        }
      }
      if (bulletHit) {
        bullets.splice(i, 1); 
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].update();
      particles[i].draw();
      if (particles[i].isDead()) particles.splice(i, 1);
    }
  } else {
    player.draw();
    for (let zombie of zombies) zombie.draw();
    for (let p of particles) p.draw();
  }

  // 💥 補回這裡遺失的結尾！
  updateHTML_UI();
}

let pitch = 0;
function tangentPitch() {
  return pitch;
}

function triggerBuff(type) {
  if (type === "HEAL") {
    player.hp = min(100, player.hp + 25);
    createExplosion(player.x, player.y, 15, color(46, 204, 113), 0, 4);
  } else if (type === "FIRE_RATE_UP") {
    if (fireRateLevel < 3) {
      fireRateLevel++;
      createExplosion(player.x, player.y, 15, color(241, 196, 15), 0, 5);
    } else {
      score += 200;
      player.hp = min(100, player.hp + 10);
      createExplosion(player.x, player.y, 20, color(255, 255, 255), 0, 6);
    }
  } else if (type === "MULTI_SHOT") {
    if (shotLevel < 3) {
      shotLevel++;
      createExplosion(player.x, player.y, 15, color(155, 89, 182), 0, 5);
    } else {
      score += 200;
      player.hp = min(100, player.hp + 10);
      createExplosion(player.x, player.y, 20, color(255, 255, 255), 0, 6);
    }
  }
}

// 將「視覺遠景」與「物理邊界」分離，消除室內房間感
function draw3DPanoramicBackground() {
  let visualSize = 6000; // 將風景推遠到 6000 (原本是 2400)
  let halfVis = visualSize / 2;
  let skyH = 1500; // 天空與遠景牆的高度相應拉高

  // ==========================================
  // 1. 遙遠的環境遠景 (不會阻擋玩家，純視覺)
  // ==========================================
  
  // 地面 (延伸到遠景邊界)
  push();
  translate(0, 20, 0); 
  rotateX(HALF_PI); 
  texture(groundImage);
  noStroke();
  plane(visualSize, visualSize); 
  pop();

  // 正上方天空
  push();
  translate(0, 20 - skyH, 0); 
  rotateX(HALF_PI); 
  texture(skyImage);
  noStroke();
  plane(visualSize, visualSize); 
  pop();

  // 遙遠的四面巨牆 (作為遠方背景)
  noStroke();
  
  // 北面 (前)
  push();
  translate(0, 20 - skyH/2, -halfVis); 
  texture(wallImage);
  plane(visualSize, skyH);
  pop();

  // 南面 (後)
  push();
  translate(0, 20 - skyH/2, halfVis); 
  rotateY(PI); 
  texture(backImage);
  plane(visualSize, skyH);
  pop();

  // 西面 (左)
  push();
  translate(-halfVis, 20 - skyH/2, 0); 
  rotateY(HALF_PI); 
  texture(leftImage);
  plane(visualSize, skyH);
  pop();

  // 東面 (右)
  push();
  translate(halfVis, 20 - skyH/2, 0); 
  rotateY(-HALF_PI); 
  texture(rightImage);
  plane(visualSize, skyH);
  pop();

  // ==========================================
  // 2. 真實的物理戰場邊界 (半透明能量結界)
  // ==========================================
  push();
  translate(0, 19, 0);
  
  // 地面的紅色警戒線
  stroke(255, 71, 87, 180); 
  strokeWeight(4);
  noFill();
  beginShape();
  vertex(-halfArena, 0, -halfArena);
  vertex(halfArena, 0, -halfArena);
  vertex(halfArena, 0, halfArena);
  vertex(-halfArena, 0, halfArena);
  endShape(CLOSE);
  
  // 半透明紅色能量牆，將透明度從 25 下調至 10，使其更接近全透明
  fill(255, 71, 87, 10); 
  noStroke();
  let fenceH = 150; // 能量牆的高度
  
  // 北結界
  push(); translate(0, -fenceH/2, -halfArena); plane(arenaSize, fenceH); pop();
  // 南結界
  push(); translate(0, -fenceH/2, halfArena); rotateY(PI); plane(arenaSize, fenceH); pop();
  // 西結界
  push(); translate(-halfArena, -fenceH/2, 0); rotateY(HALF_PI); plane(arenaSize, fenceH); pop();
  // 東結界
  push(); translate(halfArena, -fenceH/2, 0); rotateY(-HALF_PI); plane(arenaSize, fenceH); pop();
  
  pop();
}

function keyPressed() {
  if (gameOver && (key === 'r' || key === 'R')) {
    restartGame();
  }
}

function updateInfiniteProgression() {
  if (levelKills >= killsNeeded) {
    currentLevel++;
    levelKills = 0;
    zombies = []; 
    items = []; 
    bossSpawned = false;

    if (currentLevel % 3 === 0) {
      killsNeeded = 1; 
    } else {
      killsNeeded = 10 + currentLevel * 2; 
    }
  }

  if (currentLevel % 3 === 0) {
    zombieSpawnRate = 35; 
    difficultyLabel = `STAGE ${currentLevel} - BOSS RAID`;
    if (!bossSpawned) {
      zombies.push(new Zombie3D(true, currentLevel)); 
      bossSpawned = true;
    }
  } else {
    zombieSpawnRate = max(8, 45 - currentLevel * 3); 
    if (currentLevel < 3) difficultyLabel = `STAGE ${currentLevel} - EASY`;
    else if (currentLevel < 6) difficultyLabel = `STAGE ${currentLevel} - NORMAL`;
    else if (currentLevel < 9) difficultyLabel = `STAGE ${currentLevel} - HARD`;
    else if (currentLevel < 12) difficultyLabel = `STAGE ${currentLevel} - NIGHTMARE`;
    else difficultyLabel = `STAGE ${currentLevel} - HELL ULTRA`;
  }
}

function createExplosion(x, y, count, col, baseAngle, force) {
  for (let i = 0; i < count; i++) { 
    particles.push(new Particle3D(x, y, col, baseAngle, force)); 
  }
}

class Player3D {
  constructor() { this.x = 0; this.y = 0; this.size = 40; this.speed = 4.5; this.hp = 100; this.angle = 0; }
  
  updateRotation(mx, my) { 
    this.angle += mx * 0.004; 
    pitch = constrain(pitch + my * 0.005, -0.3, 0.3); 
  }
  
  move() {
    let moveX = 0;
    let moveY = 0;
    
    if (keyIsDown(65) || keyIsDown(LEFT_ARROW))  { moveX += sin(this.angle); moveY -= cos(this.angle); } 
    if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) { moveX -= sin(this.angle); moveY += cos(this.angle); } 
    if (keyIsDown(87) || keyIsDown(UP_ARROW))    { moveX += cos(this.angle); moveY += sin(this.angle); } 
    if (keyIsDown(83) || keyIsDown(DOWN_ARROW))  { moveX -= cos(this.angle); moveY -= sin(this.angle); } 

    let len = sqrt(moveX * moveX + moveY * moveY);
    if (len > 0) {
      this.x += (moveX / len) * this.speed;
      this.y += (moveY / len) * this.speed;
    }
    
    this.x = constrain(this.x, -halfArena + 40, halfArena - 40);
    this.y = constrain(this.y, -halfArena + 40, halfArena - 40);
  }
  
  draw() {}
}

class Zombie3D {
  constructor(isBoss, level) {
    this.isBoss = isBoss; let speedMultiplier = 1 + (level * 0.04); 
    if (isBoss) {
      this.size = min(180, 90 + level * 6); this.speed = 0.9 * speedMultiplier; 
      let bossIndex = level / 3; 
      this.hp = floor(1500 * pow(1.7, bossIndex - 1)); this.maxHp = this.hp; 
    } else {
      this.size = 35; this.speed = random(1.6, 2.8) * speedMultiplier; 
      this.hp = 10 + (level - 1) * 5; 
    }
    
    let spawnLimit = halfArena - 60;
    let edge = random(['top', 'bottom', 'left', 'right']);
    if (edge === 'top') { this.x = random(-spawnLimit, spawnLimit); this.y = -spawnLimit; }
    else if (edge === 'bottom') { this.x = random(-spawnLimit, spawnLimit); this.y = spawnLimit; }
    else if (edge === 'left') { this.x = -spawnLimit; this.y = random(-spawnLimit, spawnLimit); }
    else { this.x = spawnLimit; this.y = random(-spawnLimit, spawnLimit); }
  }
  update(px, py) {
    let angle = atan2(py - this.y, px - this.x);
    this.x += cos(angle) * this.speed; this.y += sin(angle) * this.speed;
  }
  draw() {
    push(); 
    translate(this.x, 0, this.y);

    // 繪製地上的黑影
    push();
    translate(0, 19, 0); 
    rotateX(HALF_PI);
    fill(0, 0, 0, 140);  
    noStroke();
    ellipse(0, 0, this.size * 1.1, this.size * 1.1); 
    pop();

    noStroke(); 
    
    // 使用 texture 取代 fill，為不同敵人套用專屬圖片
    if (this.isBoss) {
      texture(bossImage);
    } else {
      texture(enemyImage);
    }

    translate(0, -this.size/4, 0);
    box(this.size, this.size * 1.5, this.size); 
    pop();
  }
  collidesWith(px, py, pSize) { return dist(this.x, this.y, px, py) < (this.size/2 + pSize/2); }
  hitBy(bullet) { return dist(this.x, this.y, bullet.x, bullet.y) < (this.size/2 + bullet.radius); }
}

class Bullet3D {
  constructor(startX, startY, angle) { 
    this.x = startX; this.y = startY; this.angle = angle; this.radius = 4; this.speed = 18; 
    this.pitchOffset = pitch; 
  }
  update() { 
    this.x += cos(this.angle) * this.speed; 
    this.y += sin(this.angle) * this.speed; 
  }
  draw() { 
    push(); 
    translate(this.x, -15 + this.pitchOffset * 10, this.y); 
    fill(255, 230, 100); 
    noStroke(); 
    sphere(this.radius); 
    pop(); 
  }
  isOffscreen() { return (abs(this.x) > halfArena + 50 || abs(this.y) > halfArena + 50); }
}

class Item3D {
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type; this.size = 20; this.rot = 0;
  }
  draw() {
    this.rot += 0.04;
    push();
    translate(this.x, 0, this.y);

    push();
    translate(0, 19, 0); rotateX(HALF_PI);
    fill(0, 0, 0, 80); noStroke();
    ellipse(0, 0, this.size * 1.5, this.size * 1.5);
    pop();

    translate(0, -10, 0);
    rotateY(this.rot); rotateX(this.rot * 0.3);
    noFill(); strokeWeight(2.5);

    if (this.type === "HEAL") { stroke(55, 165, 105); box(this.size); } 
    else if (this.type === "FIRE_RATE_UP") { stroke(220, 170, 60); torus(this.size/2, 4); } 
    else if (this.type === "MULTI_SHOT") { stroke(130, 80, 160); cone(this.size/2, this.size); } 
    pop();
  }
  collidesWith(px, py, pSize) { return dist(this.x, this.y, px, py) < (this.size/2 + pSize/2); }
}

class Particle3D {
  constructor(x, y, col, baseAngle, force) {
    this.x = x; this.y = y; this.z = random(-5, 25); 
    let spreadAngle = baseAngle + random(-0.6, 0.6); 
    let speed = random(force * 0.3, force * 1.2);
    this.vx = cos(spreadAngle) * speed + random(-1, 1);
    this.vy = sin(spreadAngle) * speed + random(-1, 1);
    this.vz = random(-2, 4); 
    this.gravity = -0.2; 
    this.alpha = 255; 
    this.size = random(3, 7); 
    this.col = col;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    this.vz += this.gravity; this.z += this.vz;        
    this.alpha -= 6; 
    this.vx *= 0.96; this.vy *= 0.96;
  }
  draw() {
    if (this.alpha > 0) {
      push(); 
      translate(this.x, -this.z, this.y); 
      let c = color(red(this.col), green(this.col), blue(this.col), this.alpha);
      fill(c); noStroke(); box(this.size); 
      pop();
    }
  }
  isDead() { return this.alpha <= 0; }
}

function updateHTML_UI() {
  let goalOrBossText = "";
  let dmgText = 10 + floor(score / 200);

  if (currentLevel % 3 === 0) {
    let bossObj = null;
    for (let z of zombies) {
      if (z.isBoss) { bossObj = z; break; }
    }
    let bossHpDisplay = bossObj ? `${bossObj.hp} / ${bossObj.maxHp}` : "0";
    goalOrBossText = `
      <div style="display: inline-flex; align-items: center; background: rgba(142, 68, 173, 0.5); padding: 4px 12px; border-radius: 4px; border: 1px solid #9b59b6; white-space: nowrap;">
        <span style="color: #ffffff; font-size: 16px; font-weight: bold; margin-right: 8px;">BOSS HP:</span>
        <span style="color: #f1c40f; font-size: 18px; font-weight: 900; font-family: monospace;">${bossHpDisplay}</span>
      </div>
    `;
  } else {
    goalOrBossText = `<span style="color: #f1c40f; white-space: nowrap;">GOAL: ${levelKills} / ${killsNeeded} KILLS</span>`;
  }

  let rankColor = "#2ed573"; 
  if (currentLevel >= 3 && currentLevel < 6) rankColor = "#ffa502";  
  if (currentLevel >= 6 && currentLevel < 9) rankColor = "#ff4750"; 
  if (currentLevel >= 9) rankColor = "#9b59b6";                      

  let shotLvText = shotLevel >= 3 ? "MAX" : shotLevel;
  let speedLvText = fireRateLevel >= 3 ? "MAX" : fireRateLevel;

  let mouseHint = (!gameOver && !document.pointerLockElement) ? 
    `<div style="position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.6); color: #00ffff; padding: 5px 15px; border-radius: 20px; font-size: 14px; animation: blink 1s infinite alternate;">CLICK SCREEN TO LOCK MOUSE & AIM</div>` : "";

  // 💥 利用 HTML/CSS 繪製絕對居中、保證不消失的準星 (自帶黑色陰影增加對比)
  let crosshair = (!gameOver) ? `
    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 24px; height: 24px; pointer-events: none; opacity: 0.8; z-index: 9999;">
      <div style="position: absolute; top: 11px; left: 0; width: 6px; height: 2px; background: cyan; box-shadow: 0 0 2px #000;"></div>
      <div style="position: absolute; top: 11px; right: 0; width: 6px; height: 2px; background: cyan; box-shadow: 0 0 2px #000;"></div>
      <div style="position: absolute; left: 11px; top: 0; width: 2px; height: 6px; background: cyan; box-shadow: 0 0 2px #000;"></div>
      <div style="position: absolute; left: 11px; bottom: 0; width: 2px; height: 6px; background: cyan; box-shadow: 0 0 2px #000;"></div>
      <div style="position: absolute; top: 10px; left: 10px; width: 4px; height: 4px; border-radius: 50%; background: transparent; border: 1.5px solid cyan; box-shadow: 0 0 2px #000; box-sizing: border-box;"></div>
    </div>
  ` : "";

  let htmlContent = `
    <div style="display: flex; flex-direction: column; width: 100%; font-size: 20px; font-weight: bold; text-shadow: 2px 2px 4px #000; color: #ffffff;">
      
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 5px;">
        <div style="flex: 1; white-space: nowrap;">
          <span style="color: #ff4757; margin-right: 20px;">HP: ${player.hp}</span>
          <span style="color: #2ed573;">SCORE: ${score}</span>
        </div>
        
        <div style="width: 120px; text-align: center; color: #54a0ff; font-size: 16px; line-height: 1.2;">
          TIME<br>
          <span style="font-size: 20px; font-weight: 900;">${elapsedTime}s</span>
        </div>
        
        <div style="flex: 1; display: flex; justify-content: flex-end; align-items: center;">
          <span style="color: ${rankColor}; white-space: nowrap;">${difficultyLabel}</span>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div style="flex: 1; white-space: nowrap;">
          <span style="color: #f1c40f; font-size:16px; margin-right: 15px;">DMG: ${dmgText}</span>
          <span style="color: #9b59b6; font-size:14px; margin-right: 10px;">SHOT: ${shotLvText}</span>
          <span style="color: #eccc68; font-size:14px;">SPEED: ${speedLvText}</span>
        </div>
        
        <div style="width: 120px;"></div> <div style="flex: 1; display: flex; justify-content: flex-end; align-items: center;">
          ${goalOrBossText}
        </div>
      </div>

    </div>
    ${mouseHint}
    ${crosshair}
    <style>@keyframes blink { from {opacity: 0.4;} to {opacity: 1;} }</style>
  `;

  if (gameOver) {
    htmlContent += `
      <div style="position: absolute; top:0; left:0; width:800px; height:600px; background: rgba(12, 17, 28, 0.9); display:flex; flex-direction:column; justify-content:center; align-items:center; z-index: 10000;">
        <h1 style="color: #ff4757; font-size: 55px; margin: 0; letter-spacing: 2px;">GAME OVER</h1>
        <p style="font-size: 24px; margin: 15px 0; color: #fff;">Reached: <span style="color:#eccc68;">Stage ${currentLevel}</span></p>
        <p style="font-size: 20px; margin: 5px 0; color: #ddd;">Final Score: ${score} | Survived: ${elapsedTime}s</p>
        <p style="color: #888; font-size: 16px; margin-top: 30px;">Press 'R' to Respawn and Try Again</p>
      </div>
    `;
  }

  uiContainer.html(htmlContent);
}

function restartGame() {
  player = new Player3D(); zombies = []; bullets = []; particles = []; items = [];
  score = 0; currentLevel = 1; levelKills = 0; killsNeeded = 10;
  zombieSpawnRate = 45; zombieSpawnTimer = 0; gameOver = false; bossSpawned = false; fireTimer = 0;
  fireRateLevel = 1; shotLevel = 1; pitch = 0;
  difficultyLabel = "STAGE 1 - EASY"; startTime = millis(); elapsedTime = 0;
}