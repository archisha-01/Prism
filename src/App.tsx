import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import { ChaosScene } from './scene/ChaosScene'
import { InfinityScene } from './scene/InfinityScene'
import { OpeningScene } from './scene/OpeningScene'

function App() {
  const reducedMotion = usePrefersReducedMotion()
  useSmoothScroll(reducedMotion)

  return (
    <main>
      <OpeningScene />
      <ChaosScene />
      <InfinityScene />
    </main>
  )
}

export default App
