const Joi = require("joi");

const optionalText = Joi.string().allow("", null);

const provider = {
    name: Joi.string(),
    type: Joi.string().valid("local", "smb", "webdav", "s3"),
    path: optionalText.description("Target directory of a local provider"),
    url: optionalText.description("WebDAV server address or S3 endpoint"),
    folder: optionalText,
    username: optionalText,
    password: optionalText,
    share: optionalText.description("Share name of an SMB provider"),
    domain: optionalText,
    region: optionalText.description("S3 region"),
    bucket: optionalText.description("S3 bucket"),
};

module.exports.updateBackupSettingsValidation = Joi.object({
    scheduleInterval: Joi.number().integer().min(0).description("Hours between automatic backups, 0 turns them off"),
    retention: Joi.number().integer().min(0).description("Number of backups to keep per provider"),
    includeDatabase: Joi.boolean(),
    includeRecordings: Joi.boolean(),
    includeLogs: Joi.boolean(),
}).unknown(true);

module.exports.createBackupProviderValidation = Joi.object({
    ...provider,
    name: provider.name.required(),
    type: provider.type.required(),
});

module.exports.updateBackupProviderValidation = Joi.object(provider);

module.exports.s3ProviderValidation = Joi.object({
    url: Joi.string().trim().required().label("Endpoint").custom((value, helpers) => {
        const url = value.startsWith("/") ? null : URL.parse(value.includes("://") ? value : `https://${value}`);
        if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
            url.search || url.hash || url.pathname !== "/") return helpers.error("string.uri");
        return url;
    }).messages({ "string.uri": "Enter an S3 endpoint without a bucket, path or credentials" }),
    region: optionalText.trim(),
    bucket: Joi.string().trim().pattern(/^(?!\.\.?$)[^/\\?#\s]+$/).required().label("Bucket")
        .messages({ "string.pattern.base": "Enter a valid S3 bucket name" }),
    folder: optionalText.trim().max(255).pattern(/(^|\/)\.{1,2}(\/|$)/, { invert: true }).label("Path prefix")
        .messages({ "string.pattern.invert.base": "Path prefix cannot contain '.' or '..' segments" }),
    username: Joi.string().trim().required().label("Access key ID"),
    password: Joi.string().invalid("********").pattern(/\S/).required().label("Secret access key")
        .messages({ "string.pattern.base": "Secret access key is required" }),
}).unknown(true);
