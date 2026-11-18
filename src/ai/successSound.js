// 正解時に共通で鳴らす短いチャイム音。
// 外部音声ファイルを使わず、Web Audio APIで生成する。
export function playSuccessSound() {
  try {
    if (typeof window === 'undefined') return

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) return

    const context = new AudioContextClass()
    const now = context.currentTime

    if (context.state === 'suspended') {
      context.resume().catch(() => {})
    }

    // 明るい2音の短いチャイム
    ;[880, 1174.66].forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const startAt = now + index * 0.13
      const endAt = startAt + 0.42

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency, startAt)

      gain.gain.setValueAtTime(0.0001, startAt)
      gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, endAt)

      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(startAt)
      oscillator.stop(endAt + 0.02)
    })

    window.setTimeout(() => {
      context.close().catch(() => {})
    }, 900)
  } catch (error) {
    // 音声非対応・再生拒否でも採点処理には影響させない。
    console.warn('正解音を再生できませんでした:', error)
  }
}
