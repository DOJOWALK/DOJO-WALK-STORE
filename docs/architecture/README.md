# Architecture

Store Web and Admin Web are untrusted clients. They send requests to the API Gateway and render response data. All business rules, authorization, release approval, APK integrity validation, storage access and download control execute server-side.
