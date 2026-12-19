const { S3mini } = require("s3mini");
const { s3ProviderValidation } = require("../../validations/backup");

const getRegion = (hostname) => {
    if (hostname === "s3.amazonaws.com") return "us-east-1";
    const match = hostname.match(/^s3[.-](?:dualstack\.)?([a-z0-9-]+-\d+)\.amazonaws\.com(?:\.cn)?$/);
    return match?.[1] || "auto";
};

const s3Fetch = async (input, init) => {
    let res;
    try {
        res = await fetch(input, init);
    } catch (err) {
        throw err.cause ? new Error(err.cause.message || err.message, { cause: err.cause }) : err;
    }
    if (res.ok && init?.method === "GET" && String(input).includes("list-type=2")) {
        const type = res.headers.get("content-type") || "";
        if (!type.includes("xml")) {
            void res.body?.cancel();
            throw new Error("Endpoint did not return an S3 XML response");
        }
    }
    return res;
};

module.exports = class S3Provider {
    constructor(provider) {
        const { error, value } = s3ProviderValidation.validate(provider, { errors: { wrap: { label: "" } } });
        if (error) throw error;

        this.client = new S3mini({
            endpoint: `${value.url.origin}/${encodeURIComponent(value.bucket)}`,
            region: value.region || getRegion(value.url.hostname),
            accessKeyId: value.username,
            secretAccessKey: value.password,
            fetch: s3Fetch,
        });
        const folder = (value.folder || "").replace(/^\/+|\/+$/g, "");
        this.prefix = folder ? `${folder}/` : "";
    }

    async test() {
        const objects = await this.client.listObjects("/", this.prefix + "backup-", 1, { delimiter: "/" });
        if (objects === null) throw new Error("S3 bucket not found");
        return true;
    }

    async upload(buffer, name) {
        await this.client.putAnyObject(this.prefix + name, buffer);
    }

    async download(name) {
        const data = await this.client.getObjectArrayBuffer(this.prefix + name);
        if (data === null) throw new Error("Backup not found");
        return Buffer.from(data);
    }

    async list() {
        const objects = await this.client.listObjects("/", this.prefix + "backup-", undefined, { delimiter: "/" });
        if (objects === null) throw new Error("S3 bucket not found");
        const backups = [];
        for (const object of objects) {
            if (!object.Key.startsWith(this.prefix)) continue;
            const name = object.Key.slice(this.prefix.length);
            if (!/^backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.tar\.gz$/.test(name)) continue;
            backups.push({ name, size: object.Size, created: object.LastModified });
        }
        return backups.sort((a, b) => b.created - a.created || b.name.localeCompare(a.name));
    }

    async delete(name) {
        try {
            await this.client.deleteObject(this.prefix + name);
        } catch (err) {
            if (err.status !== 404) throw err;
        }
    }
};
