const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 800;
canvas.height = 600;

// Game states
const GAME_STATE = {
    CHARACTER_SELECT: 'select',
    PLAYING: 'playing',
    GAME_OVER: 'over'
};

// Character data
const CHARACTERS = {
    kris: {
        name: 'Kris',
        color: '#ff00ff',
        attacks: [
            { name: 'Slash', type: 'melee', damage: 15, cooldown: 0.8 },
            { name: 'Sword Beam', type: 'projectile', damage: 10, cooldown: 1.2, speed: 400 },
            { name: 'Cross Slash', type: 'spread', damage: 8, cooldown: 1.5 }
        ]
    },
    susie: {
        name: 'Susie',
        color: '#ff6666',
        attacks: [
            { name: 'Headbutt', type: 'melee', damage: 20, cooldown: 1 },
            { name: 'Axe Slash', type: 'projectile', damage: 12, cooldown: 1.3, speed: 350 },
            { name: 'Reckless Attack', type: 'spread', damage: 15, cooldown: 2 }
        ]
    },
    ralsei: {
        name: 'Ralsei',
        color: '#ffaaff',
        attacks: [
            { name: 'Magic Projectile', type: 'projectile', damage: 12, cooldown: 0.7, speed: 450 },
            { name: 'Star Burst', type: 'spread', damage: 10, cooldown: 1.4 },
            { name: 'Heal Pulse', type: 'heal', damage: 0, heal: 20, cooldown: 2 }
        ]
    }
};

// Game variables
let gameState = GAME_STATE.CHARACTER_SELECT;
let currentCharacter = null;
let player = null;
let enemies = [];
let projectiles = [];
let particles = [];
let score = 0;
let wave = 1;
let hp = 100;
let maxHp = 100;
let wave_timer = 0;
let wave_enemy_count = 0;
let gameTime = 0;

// Input handling
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
});
window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Character select buttons
document.querySelectorAll('.char-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        currentCharacter = btn.dataset.character;
        startGame();
    });
});

// Restart button
document.getElementById('restartBtn').addEventListener('click', () => {
    location.reload();
});

function startGame() {
    gameState = GAME_STATE.PLAYING;
    document.getElementById('characterSelect').classList.add('hidden');
    document.getElementById('gameUI').classList.remove('hidden');
    
    const charData = CHARACTERS[currentCharacter];
    player = new Player(canvas.width / 2, canvas.height - 80, charData);
    
    spawnWave();
}

function spawnWave() {
    enemies = [];
    wave_enemy_count = 3 + wave;
    
    for (let i = 0; i < wave_enemy_count; i++) {
        const x = Math.random() * (canvas.width - 100) + 50;
        const y = Math.random() * 150 + 20;
        const health = 20 + wave * 5;
        enemies.push(new Enemy(x, y, health));
    }
}

class Player {
    constructor(x, y, charData) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 50;
        this.speed = 300;
        this.charData = charData;
        this.currentAttackIndex = 0;
        this.attackTimers = [0, 0, 0];
        this.lastAttackName = '';
        this.invincible = 0;
    }
    
    update(dt) {
        // Movement
        if (keys['ArrowLeft'] || keys['a']) this.x -= this.speed * dt;
        if (keys['ArrowRight'] || keys['d']) this.x += this.speed * dt;
        if (keys['ArrowUp'] || keys['w']) this.y -= this.speed * dt;
        if (keys['ArrowDown'] || keys['s']) this.y += this.speed * dt;
        
        // Keep in bounds
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height - this.height, this.y));
        
        // Attack timers
        for (let i = 0; i < this.attackTimers.length; i++) {
            this.attackTimers[i] = Math.max(0, this.attackTimers[i] - dt);
        }
        
        // Auto attack
        if (this.attackTimers[this.currentAttackIndex] === 0) {
            this.attack(this.currentAttackIndex);
        }
        
        // Switch attacks with number keys
        if (keys['1']) this.currentAttackIndex = 0;
        if (keys['2']) this.currentAttackIndex = 1;
        if (keys['3']) this.currentAttackIndex = 2;
        
        this.invincible = Math.max(0, this.invincible - dt);
    }
    
    attack(index) {
        const attack = this.charData.attacks[index];
        this.lastAttackName = attack.name;
        this.attackTimers[index] = attack.cooldown;
        
        if (attack.type === 'melee') {
            // Melee creates nearby explosion
            for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
                const vx = Math.cos(angle) * 300;
                const vy = Math.sin(angle) * 300;
                projectiles.push(new Projectile(this.x + this.width / 2, this.y, vx, vy, attack.damage, 0.3, attack.name));
            }
            addParticles(this.x + this.width / 2, this.y, 10, this.charData.color);
        } else if (attack.type === 'projectile') {
            // Single projectile upward
            projectiles.push(new Projectile(this.x + this.width / 2, this.y, 0, -attack.speed, attack.damage, 5, attack.name));
            addParticles(this.x + this.width / 2, this.y, 5, this.charData.color);
        } else if (attack.type === 'spread') {
            // Spread attack
            for (let i = -1; i <= 1; i++) {
                const vx = i * 150;
                const vy = -400;
                projectiles.push(new Projectile(this.x + this.width / 2 + vx * 0.1, this.y, vx, vy, attack.damage, 5, attack.name));
            }
            addParticles(this.x + this.width / 2, this.y, 8, this.charData.color);
        } else if (attack.type === 'heal') {
            hp = Math.min(maxHp, hp + attack.heal);
            addParticles(this.x + this.width / 2, this.y, 15, '#00ff00');
        }
    }
    
    draw() {
        // Character body
        ctx.fillStyle = this.invincible > 0 && Math.sin(gameTime * 20) > 0 ? '#ffffff' : this.charData.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x + 8, this.y + 8, 8, 8);
        ctx.fillRect(this.x + 24, this.y + 8, 8, 8);
        
        // Attack indicator
        ctx.strokeStyle = this.charData.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x - 2, this.y - 2, this.width + 4, this.height + 4);
    }
}

class Enemy {
    constructor(x, y, health) {
        this.x = x;
        this.y = y;
        this.width = 35;
        this.height = 35;
        this.health = health;
        this.maxHealth = health;
        this.speed = 100;
        this.attackTimer = 0;
        this.shootInterval = 1.5;
        this.vx = (Math.random() - 0.5) * 200;
        this.vy = Math.random() * 50 + 50;
    }
    
    update(dt) {
        // Movement
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        
        // Bounce off walls
        if (this.x < 0 || this.x > canvas.width - this.width) this.vx *= -1;
        if (this.y < 0 || this.y > canvas.height / 2) this.vy *= -1;
        
        this.attackTimer += dt;
        
        // Shoot at player
        if (this.attackTimer > this.shootInterval && player) {
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const vx = (dx / dist) * 200;
            const vy = (dy / dist) * 200;
            projectiles.push(new EnemyProjectile(this.x + this.width / 2, this.y + this.height / 2, vx, vy, 8, 5));
            this.attackTimer = 0;
        }
    }
    
    draw() {
        // Enemy body
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Evil eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x + 6, this.y + 6, 7, 7);
        ctx.fillRect(this.x + 22, this.y + 6, 7, 7);
        
        // Health bar
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.x, this.y - 8, this.width, 4);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(this.x, this.y - 8, (this.health / this.maxHealth) * this.width, 4);
    }
}

class Projectile {
    constructor(x, y, vx, vy, damage, lifetime, name) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.lifetime = lifetime;
        this.age = 0;
        this.radius = 5;
        this.name = name;
        this.isPlayerProjectile = true;
    }
    
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.age += dt;
    }
    
    draw() {
        ctx.fillStyle = player.charData.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    
    isAlive() {
        return this.age < this.lifetime && this.x > -10 && this.x < canvas.width + 10 && this.y > -10 && this.y < canvas.height + 10;
    }
}

class EnemyProjectile {
    constructor(x, y, vx, vy, damage, lifetime) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.lifetime = lifetime;
        this.age = 0;
        this.radius = 6;
        this.isPlayerProjectile = false;
    }
    
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.age += dt;
    }
    
    draw() {
        ctx.fillStyle = '#ffff00';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    isAlive() {
        return this.age < this.lifetime && this.x > -10 && this.x < canvas.width + 10 && this.y > -10 && this.y < canvas.height + 10;
    }
}

class Particle {
    constructor(x, y, vx, vy, color, lifetime) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.lifetime = lifetime;
        this.age = 0;
        this.size = 3;
    }
    
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.age += dt;
    }
    
    draw() {
        const alpha = 1 - (this.age / this.lifetime);
        ctx.fillStyle = this.color.replace(')', `,${alpha})`.replace('rgb', 'rgba')) || this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
    }
    
    isAlive() {
        return this.age < this.lifetime;
    }
}

function addParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i;
        const speed = 150 + Math.random() * 150;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        particles.push(new Particle(x, y, vx, vy, color, 0.5));
    }
}

function checkCollisions() {
    // Player projectiles vs enemies
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        if (!proj.isPlayerProjectile) continue;
        
        for (let j = enemies.length - 1; j >= 0; j--) {
            const enemy = enemies[j];
            const dx = proj.x - (enemy.x + enemy.width / 2);
            const dy = proj.y - (enemy.y + enemy.height / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < proj.radius + enemy.width / 2) {
                enemy.health -= proj.damage;
                addParticles(proj.x, proj.y, 8, '#ff00ff');
                projectiles.splice(i, 1);
                
                if (enemy.health <= 0) {
                    score += 100;
                    addParticles(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 15, '#ffff00');
                    enemies.splice(j, 1);
                }
                break;
            }
        }
    }
    
    // Enemy projectiles vs player
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        if (proj.isPlayerProjectile) continue;
        
        const dx = proj.x - (player.x + player.width / 2);
        const dy = proj.y - (player.y + player.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < proj.radius + player.width / 2 && player.invincible <= 0) {
            hp -= proj.damage;
            player.invincible = 0.5;
            addParticles(proj.x, proj.y, 10, '#ff0000');
            projectiles.splice(i, 1);
            
            if (hp <= 0) {
                gameState = GAME_STATE.GAME_OVER;
                document.getElementById('gameUI').classList.add('hidden');
                document.getElementById('gameOver').classList.remove('hidden');
                document.getElementById('finalScore').textContent = score;
            }
        }
    }
}

function update(dt) {
    gameTime += dt;
    
    if (gameState !== GAME_STATE.PLAYING) return;
    
    player.update(dt);
    
    enemies.forEach(enemy => enemy.update(dt));
    
    projectiles = projectiles.filter(p => p.isAlive());
    projectiles.forEach(p => p.update(dt));
    
    particles = particles.filter(p => p.isAlive());
    particles.forEach(p => p.update(dt));
    
    checkCollisions();
    
    // Wave progression
    if (enemies.length === 0) {
        wave++;
        spawnWave();
    }
    
    // Update UI
    document.getElementById('hp').textContent = Math.max(0, hp);
    document.getElementById('wave').textContent = wave;
    document.getElementById('score').textContent = score;
    document.getElementById('attackName').textContent = player.lastAttackName;
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Grid background
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 50) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 50) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }
    
    if (gameState === GAME_STATE.PLAYING) {
        enemies.forEach(enemy => enemy.draw());
        projectiles.forEach(proj => proj.draw());
        particles.forEach(p => p.draw());
        player.draw();
    }
}

let lastTime = Date.now();

function gameLoop() {
    const now = Date.now();
    const dt = Math.min((now - lastTime) / 1000, 0.016);
    lastTime = now;
    
    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}

gameLoop();