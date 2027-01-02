package com.inknlens.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import android.window.OnBackInvokedDispatcher

private const val SITE = "https://ink-n-lens.vercel.app"
/** The tools, not the website's front page. */
private const val START = "$SITE/?view=home"
private const val FILE_REQUEST = 1
private const val MIC_REQUEST = 2

/** Shows the Ink n Lens web app, adding what a plain web view lacks: uploads, microphone and downloads. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var errorView: View
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var micRequest: PermissionRequest? = null
    private var pageCrashed = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        errorView = buildErrorView()
        val root = FrameLayout(this)
        root.addView(web, MATCH_PARENT, MATCH_PARENT)
        root.addView(errorView, MATCH_PARENT, MATCH_PARENT)
        // Keep content clear of the status bar, navigation bar and keyboard.
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                WindowInsets.CONSUMED
            } else {
                insets
            }
        }
        setContentView(root)

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false // uploads do not need it
        web.settings.userAgentString = web.settings.userAgentString + " InkNLensAndroid"
        web.addJavascriptInterface(Saver(), "InkAndroid")
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        web.setDownloadListener { url, userAgent, disposition, mime, _ ->
            download(url, userAgent, URLUtil.guessFileName(url, disposition, mime))
        }
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(START)

        // Android 16 no longer calls onBackPressed for apps that target it.
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { goBack() }
        }
    }

    private fun isOurs(uri: Uri) = uri.scheme == "https" && uri.host == Uri.parse(SITE).host

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (!request.isForMainFrame || isOurs(request.url)) return false
            openOutside(request.url)
            return true
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            errorView.visibility = View.GONE
        }

        override fun onPageFinished(view: WebView, url: String) {
            view.evaluateJavascript(DOWNLOAD_HOOK, null)
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) errorView.visibility = View.VISIBLE
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode >= 500) errorView.visibility = View.VISIBLE
        }

        /** Without this, Android closes the whole app when it reclaims the page's memory. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            pageCrashed = true
            recreate()
            return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(
            view: WebView,
            callback: ValueCallback<Array<Uri>>,
            params: FileChooserParams,
        ): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            return try {
                startActivityForResult(params.createIntent(), FILE_REQUEST)
                true
            } catch (e: ActivityNotFoundException) {
                fileCallback = null
                false
            }
        }

        override fun onPermissionRequest(request: PermissionRequest) {
            val wantsMic = PermissionRequest.RESOURCE_AUDIO_CAPTURE in request.resources
            if (!wantsMic || !isOurs(request.origin)) {
                request.deny()
            } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                micRequest = request
                requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), MIC_REQUEST)
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != FILE_REQUEST) return
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
        fileCallback = null
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != MIC_REQUEST) return
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            micRequest?.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
        } else {
            micRequest?.deny()
        }
        micRequest = null
    }

    /** Called from the page for files it built in memory (text and audio). */
    inner class Saver {
        @JavascriptInterface
        fun save(name: String, mime: String, base64: String) {
            val saved = runCatching {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name.replace(Regex("[\\\\/:*?\"<>|]"), "_"))
                    put(MediaStore.Downloads.MIME_TYPE, mime.substringBefore(';'))
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
                contentResolver.openOutputStream(uri)!!.use { it.write(Base64.decode(base64, Base64.DEFAULT)) }
            }.isSuccess
            toast(if (saved) R.string.saved else R.string.save_failed)
        }

        /** Called from the page for files that live on a server. */
        @JavascriptInterface
        fun fetch(url: String, name: String) {
            runOnUiThread { download(url, web.settings.userAgentString, name) }
        }
    }

    private fun download(url: String, userAgent: String, name: String) {
        if (!url.startsWith("https://")) return
        val request = DownloadManager.Request(Uri.parse(url))
            .addRequestHeader("User-Agent", userAgent)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name.replace('/', '_'))
        runCatching { getSystemService(DownloadManager::class.java).enqueue(request) }
            .onFailure { toast(R.string.save_failed) }
    }

    private fun openOutside(uri: Uri) {
        if (uri.scheme !in listOf("https", "http", "mailto", "tel")) return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (ignored: ActivityNotFoundException) {
        }
    }

    private fun toast(message: Int) = runOnUiThread { Toast.makeText(this, message, Toast.LENGTH_SHORT).show() }

    private fun buildErrorView(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(48, 48, 48, 48)
        val background = obtainStyledAttributes(intArrayOf(android.R.attr.colorBackground))
        setBackgroundColor(background.getColor(0, 0))
        background.recycle()
        visibility = View.GONE
        addView(TextView(context).apply {
            setText(R.string.offline)
            gravity = Gravity.CENTER
        })
        addView(Button(context).apply {
            setText(R.string.retry)
            setOnClickListener { web.reload() }
        }, WRAP_CONTENT, WRAP_CONTENT)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (!pageCrashed) web.saveState(outState)
    }

    /** For Android 12 and older. Newer versions use the callback registered in onCreate, which lint does not see. */
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = goBack()

    private fun goBack() {
        if (web.canGoBack()) web.goBack() else finish()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}

/** Routes the page's download links (including ones clicked from script) to Android. */
private const val DOWNLOAD_HOOK = """
(function () {
  if (window.__inkHooked) return;
  window.__inkHooked = true;
  function save(a) {
    var url = a.href, name = a.download || url.split('/').pop().split('?')[0] || 'ink-n-lens';
    if (!/^(blob|data):/.test(url)) { InkAndroid.fetch(url, name); return; }
    fetch(url).then(function (r) { return r.blob(); }).then(function (blob) {
      var reader = new FileReader();
      reader.onload = function () {
        InkAndroid.save(name, blob.type || 'application/octet-stream', reader.result.split(',')[1]);
      };
      reader.readAsDataURL(blob);
    });
  }
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download') && !this.isConnected) save(this); else click.call(this);
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[download]');
    if (a) { e.preventDefault(); save(a); }
  }, true);
})();
"""
