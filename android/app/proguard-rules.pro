# The web page calls these by name (window.InkAndroid).
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
