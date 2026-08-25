import fs from 'fs'
import path from 'path'
import http from 'http';
import SocketIO from 'socket.io';
import express from 'express'
import GameApi from './routes/Games';
import {GameEvent, IGameApi, ROOM_GAME, WordEvent} from '@gameTypes';
import words from '@shared/Words';
import logger from '@shared/Logger'

const app = express()
export const httpServer = http.createServer(app);

app.get('/ping', (req, res) => res.end('Server up'))

// Serve static assets
const staticRoot = process.env.STATIC_ROOT ?? '../ui/build'
const fallbackPage = path.resolve(staticRoot, 'index.html');
if (fs.existsSync(fallbackPage)) {
    httpServer.on('listening', () => logger.info('Serving static files from: ' + staticRoot))
    app.use(express.static(staticRoot));
    app.use((req, res) => res.sendFile(fallbackPage))
}

const io = SocketIO(httpServer, {
    path: '/api',
    serveClient: false,
});

interface GamesApiCall {
    action: keyof IGameApi,
    auth: string,
    params: any[]
}
type ErrorFirstCallback = (error?: any, data?: any) => void;

io.on('connection', (socket) => {
    // GameController
    socket.on(GameEvent.ApiCall, ({ action, auth, params }: GamesApiCall, ack: ErrorFirstCallback) => {
        const gameApi = new GameApi(io.sockets, auth);

        if (!gameApi[action]) {
            ack('Invalid action');
        }

        (gameApi[action] as any)(...params)
            .then((responseData: any) => ack(null, responseData))
            .catch((error: any) => ack(error));
    });

    socket.on(GameEvent.Subscribe, (room: string, ack: ErrorFirstCallback) => {
        socket.join(room, ack);
    });
    socket.on(GameEvent.Unsubscribe, (room: string, ack: ErrorFirstCallback) => {
        socket.leave(room, ack);
    });
    socket.on(GameEvent.Confetti, (gameId: string, colors: string[]) => {
        socket.in(ROOM_GAME(gameId)).emit(GameEvent.Confetti, colors);
    });
    socket.on(WordEvent.GetRandom, async (language: 'de'|'en', callback: (word: string)=>void) => {
        const word = await words.getRandom(language);
        callback(word);
    });
});

export default io;
