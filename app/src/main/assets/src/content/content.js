if (window.location.href === 'https://mentari.unpam.ac.id/login') {
  console.log('Ekstensi tidak aktif di halaman login.')
} else {
  ;(function () {
    console.log('Ekstensi berjalan di mentari.unpam.ac.id')

    // Buat tombol baru
    let button = document.createElement('button')
    button.innerText = 'Start Tracking'
    button.id = 'runTokenButton'
    button.style.position = 'fixed'
    button.style.display = 'none'
    button.style.bottom = '20px'
    button.style.right = '20px'
    button.style.background = '#0070f3'
    button.style.color = 'white'
    button.style.border = 'none'
    button.style.padding = '10px 20px'
    button.style.fontSize = '14px'
    button.style.cursor = 'pointer'
    button.style.borderRadius = '5px'
    button.style.zIndex = '10000'
    button.style.boxShadow = '0 4px 14px rgba(0, 118, 255, 0.3)'
    button.style.fontFamily =
      "-apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    button.style.fontWeight = '500'

    // Hover effect
    button.addEventListener('mouseover', function () {
      this.style.background = '#0056b3'
    })

    button.addEventListener('mouseout', function () {
      this.style.background = '#0070f3'
    })

    // Tambahkan tombol ke halaman
    document.body.appendChild(button)

    // Bridge pesan dari token.js (MAIN world) ke background service worker
    window.addEventListener('message', (event) => {
      if (event.source !== window || !event.data || event.data.source !== 'MM_PAGE_BRIDGE') {
        return
      }
      const { requestId, payload } = event.data
      chrome.runtime.sendMessage(payload, (response) => {
        window.postMessage(
          {
            source: 'MM_EXT_BRIDGE',
            requestId,
            response: chrome.runtime.lastError
              ? { ok: false, error: chrome.runtime.lastError.message }
              : response || { ok: false, error: 'Tidak ada respons.' },
          },
          window.location.origin,
        )
      })
    })

    // Fungsi untuk mengklik tombol (hanya muat token.js jika sesi valid di server)
    async function clickButton() {
      const session = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'MM_CHECK_SESSION' }, (res) => {
          resolve(res || { ok: false })
        })
      })
      if (!session.ok) {
        console.log('Sesi belum aktif atau tidak valid di server.')
        return
      }

      if (window.toggleTokenPopup) {
        window.toggleTokenPopup()
      } else {
        let tokenScript = document.createElement('script')
        tokenScript.src = chrome.runtime.getURL('src/auth/token.js')
        tokenScript.id = 'mentari-mod-token-script'

        const localVersion = chrome.runtime.getManifest().version
        tokenScript.dataset.version = localVersion

        tokenScript.onload = function () {
          if (window.toggleTokenPopup) {
            window.toggleTokenPopup()
          }
        }
        document.body.appendChild(tokenScript)
      }
    }
    // Tambahkan event listener untuk menjalankan token.js
    button.addEventListener('click', clickButton)

    // Auto-click dengan delay 1 detik
    setTimeout(function () {
      console.log('Auto-clicking Start Tracking button after 1 second delay')
      clickButton()
    }, 1000)
  })()
}
