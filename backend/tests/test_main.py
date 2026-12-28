"""
Backend Tests — Module 0
=========================
Tests for the basic FastAPI application endpoints.
Run with: pytest tests/ -v
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch

from app.main import app

client = TestClient(app)


class TestRootEndpoint:
    """Tests for the root GET / endpoint."""

    def test_root_returns_200(self):
        """Root endpoint should return HTTP 200."""
        response = client.get("/")
        assert response.status_code == 200

    def test_root_returns_service_info(self):
        """Root endpoint should return service name and version."""
        response = client.get("/")
        data = response.json()
        assert "service" in data
        assert "version" in data
        assert "lung" in data["service"].lower()

    def test_root_contains_docs_link(self):
        """Root endpoint should include a docs URL."""
        response = client.get("/")
        data = response.json()
        assert "docs" in data


class TestHealthEndpoint:
    """Tests for GET /api/health."""

    def test_health_returns_200(self):
        """Health endpoint should return HTTP 200."""
        response = client.get("/api/health")
        assert response.status_code == 200

    def test_health_returns_healthy_status(self):
        """Health endpoint should return status: healthy."""
        response = client.get("/api/health")
        data = response.json()
        assert data["status"] == "healthy"

    def test_health_returns_service_name(self):
        """Health endpoint should include the service name."""
        response = client.get("/api/health")
        data = response.json()
        assert "service" in data
        assert "lung-diagnostic-copilot-backend" in data["service"]

    def test_health_includes_database_status(self):
        """Health endpoint should include a database connectivity status."""
        response = client.get("/api/health")
        data = response.json()
        assert "database" in data
        # Value should be either 'connected' or 'disconnected'
        assert data["database"] in ("connected", "disconnected")


class TestPlaceholderRoutes:
    """Tests for placeholder API routes — verify they return 501."""

    def test_auth_register_returns_501(self):
        response = client.post("/api/v1/auth/register")
        assert response.status_code == 501

    def test_auth_login_returns_501(self):
        response = client.post("/api/v1/auth/login")
        assert response.status_code == 501

    def test_patients_list_returns_501(self):
        response = client.get("/api/v1/patients/")
        assert response.status_code == 501

    def test_scans_list_returns_501(self):
        response = client.get("/api/v1/scans/")
        assert response.status_code == 501
