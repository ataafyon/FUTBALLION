"use client";

// GEL-13 (#316): 3D sahne için ayrı hata sınırı. Sahne çökerse sayfanın geri kalanı çalışmaya devam eder;
// LiveMatch rapor gönderir ve 2D'ye geçer.
import { Component, type ReactNode } from "react";

export class Scene3DBoundary extends Component<{ children: ReactNode; onFailure: (error: unknown) => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onFailure(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
