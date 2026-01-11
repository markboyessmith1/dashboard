#!/bin/bash

# Generate self-signed SSL certificates for development
# These certificates are NOT suitable for production use

CERT_DIR="$(dirname "$0")/../certs"
mkdir -p "$CERT_DIR"

echo "Generating self-signed SSL certificates for development..."
echo "These certificates will be valid for 365 days."

openssl req -x509 -newkey rsa:4096 -nodes \
  -keyout "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.crt" \
  -days 365 \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,DNS:*.localhost,IP:127.0.0.1,IP:::1"

echo ""
echo "Certificates generated successfully!"
echo "Certificate: $CERT_DIR/server.crt"
echo "Private Key: $CERT_DIR/server.key"
echo ""
echo "Note: Your browser will show a security warning for self-signed certificates."
echo "This is normal for development. You can proceed by accepting the certificate."





