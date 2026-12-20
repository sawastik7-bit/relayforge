
export function validateEndpointUrl(url: string) {
    if (!url.trim()) {
        return {
            urlParseCheck: false,
            message: "URL not found"
        };
    }

    try {
        const myURL = new URL(url);

        if (!myURL.hostname) {
            return {
                urlParseCheck: false,
                message: "Hostname not found"
            };
        }

        if (
            myURL.protocol !== "http:" &&
            myURL.protocol !== "https:"
        ) {
            return {
                urlParseCheck: false,
                message: "Unsupported protocol"
            };
        }

        return {
            urlParseCheck: true,
            message: "Valid URL",
            normalizedUrl: myURL.toString()
        };

    } catch {
        return {
            urlParseCheck: false,
            message: "Invalid URL format"
        };
    }
}
