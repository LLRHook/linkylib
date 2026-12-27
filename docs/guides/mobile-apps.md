# Sharing from a mobile app

A chat app builds the preview from the web page behind the link. It never asks the app that shared it. So two things are needed:

1. **A public web page for the content**, for example `https://dimes.example/r/8412`. Its server uses linkylib to write the tags.
2. **The app shares that address** as a link, not as a picture or a block of text.

An app without a web page for the content cannot get a preview. A small page that shows the result and a link to the app is enough.

## iOS

```swift
import SwiftUI

struct ShareResult: View {
    let id: Int
    var body: some View {
        ShareLink(item: URL(string: "https://dimes.example/r/\(id)")!)
    }
}
```

## Android

```kotlin
val send = Intent(Intent.ACTION_SEND).apply {
    type = "text/plain"
    putExtra(Intent.EXTRA_TEXT, "https://dimes.example/r/$id")
}
startActivity(Intent.createChooser(send, null))
```

## React Native, Flutter and others

Use the share function of the framework with the same address and nothing else. On iOS, pass it as a URL where the function has a field for one.

## Check it

```
npx linkylib check https://dimes.example/r/8412
```

The page must open without a login. If it needs one, the preview shows what a visitor without an account sees.
