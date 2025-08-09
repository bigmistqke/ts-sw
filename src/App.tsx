import { createSignal, For, Show, type Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import 'tm-textarea'
import styles from './App.module.css'
import { createServiceWorker } from './utils'

const App: Component = () => {
  let iframe: HTMLIFrameElement

  const [currentFileName, setCurrentFileName] = createSignal('/index.html')
  const [fs, setFs] = createStore<Record<string, { type: string; content: string }>>({
    '/index.html': {
      type: 'text/html',
      content: /*html */ `<button id="button">hallo</button>
<script src="./index-hmr.js" type="module"></script>
    `,
    },
    '/index-hmr.js': {
      type: 'text/javascript',
      content: `import { hmr } from "./hmr.js"
hmr(async () => {
  const date = new Date().getTime()
  const module = await import(\`./index.js?\${date}\`)
  return module.default()
})`,
    },
    '/index.js': {
      type: 'text/javascript',
      content: `export default () => {
  const controller = new AbortController();

  document.querySelector('#button')
    .addEventListener(
      'click', 
      () => console.log('clicked!'), 
      { signal: controller.signal }
    )

  document.body.style.background = 'blue'

  return () => controller.abort()
}`,
    },
    '/hmr.js': {
      type: 'text/javascript',
      content: `const callbacks = [];
const cleanups = [];

// Fetch stream from fsw-hmr
fetch('/fsw-hmr').then(async (response) => {
  const reader = response.body.getReader()
  try {
    while (!(await reader.read()).done) {
      // Run cleanups
      cleanups.forEach(callback => callback())
      
      // Clear cleanups
      cleanups.length = 0

      // Run callbacks
      await Promise.all(callbacks.map(async callback => {
        const result = await callback()
        if(result){
          // Add cleanup function to cleanups
          cleanups.push(result)
        }
      }))
    }
  } catch(error){
    console.error(error)
  }
}).catch(console.error)

export async function hmr(callback){
  callbacks.push(callback)
  const result = await callback()

  if(result){
    cleanups.push(result)
  }
}`,
    },
  })
  const currentFile = () => fs[currentFileName()]

  const sw = createServiceWorker('../sw.ts', upload)

  function upload() {
    return fetch('./fsw', {
      body: JSON.stringify(fs),
      method: 'POST',
    })
  }

  return (
    <div class={styles.app}>
      <div class={styles.editor}>
        <div class={styles.row}>
          <For each={Object.keys(fs)}>
            {name => <button onClick={() => setCurrentFileName(name)}>{name}</button>}
          </For>
        </div>
        <tm-textarea
          style={{ padding: '5px' }}
          lang={currentFile().type.split('/')[1]}
          value={currentFile().content}
          onInput={event => {
            setFs(currentFileName(), 'content', event.currentTarget.value)
            upload()
          }}
        />
      </div>
      <div class={styles.preview}>
        <Show when={sw()}>
          <div class={styles.row}>
            <button onClick={upload}>reload</button>
          </div>
          <iframe ref={iframe!} src={/* @vite-ignore */ './fsw/index.html'} />
        </Show>
      </div>
    </div>
  )
}

export default App
