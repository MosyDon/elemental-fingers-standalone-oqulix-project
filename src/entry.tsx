import {createRoot} from 'react-dom/client'

if(new URLSearchParams(location.search).has('lab')) {
  void import('./main')
} else {
  void import('./game/Game').then(({default:Game})=>createRoot(document.getElementById('root')!).render(<Game/>))
}

