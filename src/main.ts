import '@fontsource/baloo-2/500.css'
import '@fontsource/baloo-2/700.css'
import '@fontsource/baloo-2/800.css'
import '@fontsource/rozha-one/400.css'
import '@fontsource/martel/400.css'
import '@fontsource/martel/700.css'
import './style.css'
import 'pixi.js/unsafe-eval' // despite its name, this lets PixiJS run where eval is forbidden
import { Game } from './game/game'

new Game().start(document.querySelector<HTMLCanvasElement>('#town')!).catch((e) => {
  console.error(e)
  document.querySelector('#ui')!.textContent = 'The town could not be drawn. Paisa Nagar needs a browser with WebGL turned on.'
})
