// If any page crashes while drawing, show a friendly message instead of a blank screen.
// (This must be a class: React has no hook for catching render errors.)
import { Component } from "react";

class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">Something went wrong</h1>
        <p className="mt-2 text-stone-500">Please reload the page. If it happens again, tell us.</p>
        <button className="btn mt-6" onClick={() => window.location.assign("/")}>Back to the shop</button>
      </div>
    );
  }
}

export default ErrorBoundary;
