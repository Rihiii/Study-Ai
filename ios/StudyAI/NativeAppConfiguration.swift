import Foundation

enum NativeAppConfiguration {
    static let displayName = "StudyAI"
    static let bundleIdentifier = "jp.studyai.ios"
    static let minimumIOSVersion = "16.0"

    // Supabase client credentials are intentionally publishable in iOS client apps.
    static let supabaseURL = "https://uoylsalfafjomrtgkzav.supabase.co"
    static let supabasePublishableKey = "sb_publishable_HfMCXkNyhbxfDkSC051W9g_GYxf2Ild"
}
