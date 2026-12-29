/*
 * What a student sees while the editor downloads: about 5 MB the first time, which is minutes on a slow connection.
 * The build writes this file and start-screen.html into the page itself, so they show before the editor has arrived.
 * Nothing converts this file, and it runs before old-browsers.js, so keep it to what Chrome 90 understands.
 */
(function () {
    const screen = document.getElementById('start-screen');
    const title = document.getElementById('start-title');
    const message = document.getElementById('start-message');
    const again = document.getElementById('start-again');
    const game = document.getElementById('start-game');
    const canvas = game.querySelector('canvas');
    const play = game.querySelector('button');
    const pen = canvas.getContext('2d');

    // The editor itself is the last script of the page's head. The one before it is for older browsers.
    const scripts = Array.from(document.querySelectorAll('head script[src]')).map(script => script.src);
    const editor = scripts[scripts.length - 1];
    let missed = false;

    const OPENING = title.textContent;
    const WAITING = 'Getting the blocks ready';
    const SLOW = 'Still downloading. The first time takes longest, and after that the editor opens faster.';
    const OFFLINE = 'You are offline. Check your internet connection.';
    let waiting = WAITING;
    let failed = false;
    let done = false;
    let gameTimer = 0;
    let slowTimer = 0;

    // The game. Sizes are in the canvas's own units, 480 across, and times are in seconds.
    const GROUND = 150;
    const COLOURS = ['#ffbf00', '#59c059', '#ff8c1a', '#cf63cf'];
    const player = {x: 56, width: 30, height: 34, y: 0, speed: 0};
    let blocks = [];
    let score = 0;
    let best = 0;
    let nextBlock = 0;
    let running = false;
    let last = 0;

    const box = function (x, y, width, height, radius, colour) {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.moveTo(x + radius, y);
        pen.arcTo(x + width, y, x + width, y + height, radius);
        pen.arcTo(x + width, y + height, x, y + height, radius);
        pen.arcTo(x, y + height, x, y, radius);
        pen.arcTo(x, y, x + width, y, radius);
        pen.fill();
    };

    const draw = function () {
        pen.clearRect(0, 0, 480, 180);
        pen.fillStyle = '#8fb8e8';
        pen.fillRect(0, GROUND, 480, 3);
        for (const block of blocks) box(block.x, GROUND - block.height, block.width, block.height, 5, block.colour);
        const top = GROUND - player.height - player.y;
        box(player.x, top, player.width, player.height, 8, '#fff');
        box(player.x + 14, top + 9, 4, 8, 2, '#111');
        box(player.x + 22, top + 9, 4, 8, 2, '#111');
        pen.fillStyle = '#fff';
        pen.font = 'bold 18px Arial, sans-serif';
        pen.fillText(`Score ${score}`, 14, 28);
        if (best) pen.fillText(`Best ${best}`, 396, 28);
    };

    const step = function (now) {
        if (!running) return;
        // A tab that was hidden, or a computer busy with the editor, must not make the game leap ahead.
        const time = Math.min((now - last) / 1000, 0.04);
        last = now;
        player.speed -= 1500 * time;
        player.y = Math.max(0, player.y + (player.speed * time));
        const pace = Math.min(170 + (score * 5), 320);
        nextBlock -= time;
        if (nextBlock <= 0) {
            blocks.push({
                x: 480,
                width: 24,
                height: score > 3 && Math.random() < 0.4 ? 40 : 24,
                colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
                passed: false
            });
            nextBlock = 1.3 + Math.random();
        }
        for (const block of blocks) {
            block.x -= pace * time;
            if (!block.passed && block.x + block.width < player.x) {
                block.passed = true;
                score += 1;
            }
            // A few units of overlap are forgiven.
            const touches = block.x + 5 < player.x + player.width && block.x + block.width - 5 > player.x &&
                player.y < block.height - 5;
            if (touches) running = false;
        }
        blocks = blocks.filter(block => block.x > -block.width);
        if (!running) {
            best = Math.max(best, score);
            play.textContent = 'Play again';
            play.hidden = false;
        }
        draw();
        if (running) requestAnimationFrame(step);
    };

    const jump = function () {
        if (running && player.y === 0) player.speed = 540;
    };

    play.addEventListener('click', () => {
        blocks = [];
        score = 0;
        nextBlock = 0.8;
        player.y = 0;
        player.speed = 0;
        running = true;
        play.hidden = true;
        canvas.focus();
        last = performance.now();
        requestAnimationFrame(step);
    });
    canvas.addEventListener('pointerdown', jump);
    const onKey = function (event) {
        if (!running || (event.key !== ' ' && event.key !== 'ArrowUp')) return;
        event.preventDefault();
        if (!event.repeat) jump();
    };
    document.addEventListener('keydown', onKey);

    const say = function () {
        if (!failed) message.textContent = navigator.onLine === false ? OFFLINE : waiting;
    };
    const showGame = function () {
        game.hidden = false;
        draw();
    };
    const waitLonger = function () {
        waiting = SLOW;
        say();
    };
    const fail = function (heading, text, canTryAgain) {
        if (done || failed) return;
        failed = true;
        title.textContent = heading;
        message.textContent = text;
        again.hidden = !canTryAgain;
        // Nothing else to press, so it is clear what to do.
        running = false;
        clearTimeout(gameTimer);
        clearTimeout(slowTimer);
        game.hidden = true;
    };
    const failDownload = function () {
        fail('The block editor did not download', 'Check your internet connection, then try again.', true);
    };
    // Downloads the editor again on the same page. After a reload the browser no longer says which app opened the
    // editor, and then it could not open or save the student's project (logiclabs-bridge.js).
    const tryAgain = function () {
        failed = false;
        missed = false;
        waiting = WAITING;
        title.textContent = OPENING;
        again.hidden = true;
        play.hidden = false;
        say();
        showGame();
        slowTimer = setTimeout(waitLonger, 10000);
        for (const old of document.querySelectorAll('head script[src]')) old.remove();
        for (const src of scripts) {
            const script = document.createElement('script');
            script.src = src;
            // In this order, as the first time.
            script.async = false;
            document.head.appendChild(script);
        }
    };
    const onError = function (event) {
        // A script that did not download reports it on its own element, and one that stopped reports it on the window.
        if (event.target === window) {
            // Anything else that stops, such as a script a browser extension put here, does not stop the editor.
            if (event.filename !== editor) return;
            if (missed) failDownload();
            else fail('The block editor did not start', 'Reload the page. If it still does not open, tell your tutor.');
        } else if (event.target.src === editor) {
            failDownload();
        } else if (event.target.tagName === 'SCRIPT') {
            // A newer browser opens the editor without it. An older one stops with an error, which comes next.
            missed = true;
        }
    };
    const onOnline = function () {
        if (failed && !again.hidden) tryAgain();
        else say();
    };
    again.addEventListener('click', tryAgain);
    window.addEventListener('error', onError, true);
    window.addEventListener('offline', say);
    window.addEventListener('online', onOnline);

    // On a fast connection the editor is there before the game is, so nothing flashes past.
    gameTimer = setTimeout(showGame, 2000);
    slowTimer = setTimeout(waitLonger, 10000);
    say();

    // The editor sends this when it is on the page (hide-start-screen.js).
    window.addEventListener('logiclabs-editor-started', () => {
        done = true;
        running = false;
        clearTimeout(gameTimer);
        clearTimeout(slowTimer);
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('error', onError, true);
        window.removeEventListener('offline', say);
        window.removeEventListener('online', onOnline);
        screen.remove();
    }, {once: true});
}());
