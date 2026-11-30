export class UnsupportedFormatError extends Error {
  constructor(message = "Unsupported or unrecognized image format") {
    super(message);
    this.name = "UnsupportedFormatError";
  }
}

export class CorruptImageError extends Error {
  constructor(message = "Image data is corrupt or truncated") {
    super(message);
    this.name = "CorruptImageError";
  }
}

export class UnsupportedOperationError extends Error {
  constructor(message = "Operation is not supported for this image format") {
    super(message);
    this.name = "UnsupportedOperationError";
  }
}
