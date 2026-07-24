#!/usr/bin/env python3
"""
Architecture and Tech Stack Diagram Generator for Taseki (他責モンスター)
This script uses the 'diagrams' library to generate a high-quality architecture diagram.
To run this script, please install the dependencies:
    pip install diagrams
And ensure Graphviz (dot) is installed on your system.
"""

from diagrams import Diagram, Cluster, Edge
from diagrams.programming.framework import React
from diagrams.programming.language import TypeScript
from diagrams.saas.social import Github
from diagrams.generic.storage import Storage
from diagrams.generic.device import Web
from diagrams.generic.html import HTML5
from diagrams.generic.compute import Rack

graph_attr = {
    "fontsize": "16",
    "bgcolor": "#1e1e2e",
    "fontcolor": "#cdd6f4",
}

node_attr = {
    "fontcolor": "#cdd6f4",
    "fontsize": "12",
}

with Diagram(
    name="Taseki (他責モンスター) System Architecture",
    show=False,
    filename="taseki_architecture",
    direction="LR",
    graph_attr=graph_attr,
) as diag:

    # External Provider
    github_api = Github("GitHub REST API\n(Repos, Commits, Issues)")
    github_oauth = Github("GitHub OAuth Server\n(Token Authentication)")

    with Cluster("User Browser (Client Front-end)", graph_attr={"bgcolor": "#313244", "fontcolor": "#cdd6f4", "label": "Client-Side SPA"}):
        browser = Web("Web Browser")

        with Cluster("React SPA Stack", graph_attr={"bgcolor": "#45475a", "fontcolor": "#a6adc8", "label": "Tech Stack"}):
            react_app = React("React 19 / Vite")
            ts = TypeScript("TypeScript 6.0")
            tailwind = HTML5("Tailwind CSS v4\n(Styling)")
            
        with Cluster("Core Gameplay Systems", graph_attr={"bgcolor": "#585b70", "fontcolor": "#bac2de", "label": "Engines"}):
            three_js = HTML5("Three.js\n(Monster 3D Renderer)")
            pixel_gen = HTML5("Procedural Pixel Art\n(12x12 Grid Gen)")
            audio_engine = HTML5("Web Audio API\n(Retro Synth SFX)")
            
        local_storage = Storage("LocalStorage\n(Game Save Slots 1-3)")
        offline_mode = Storage("Offline Cartridges\n(Mock Repo Generator)")

    with Cluster("Development Proxy Server", graph_attr={"bgcolor": "#313244", "fontcolor": "#cdd6f4", "label": "Dev Proxy"}):
        vite_proxy = Rack("Vite Dev Server Proxy\n(/github-oauth)")

    # Client connections
    browser >> Edge(color="#89b4fa", label="Launches") >> react_app
    react_app >> Edge(color="#cba6f7", style="dashed") >> ts
    react_app >> Edge(color="#a6e3a1") >> tailwind

    # System connections
    react_app >> Edge(color="#f9e2af") >> three_js
    react_app >> Edge(color="#f9e2af") >> pixel_gen
    react_app >> Edge(color="#f9e2af") >> audio_engine

    # Storage and Offline Flow
    react_app >> Edge(color="#eba0ac", label="Saves/Loads") >> local_storage
    react_app >> Edge(color="#f38ba8", style="dotted", label="Fallback") >> offline_mode

    # Network / API calls
    react_app >> Edge(color="#89dceb", label="API Requests (with Token)") >> github_api
    react_app >> Edge(color="#b4befe", label="Redirect Auth") >> github_oauth
    
    # OAuth Token Exchange Proxy Flow
    react_app >> Edge(color="#b4befe", label="1. Auth Code Exchange") >> vite_proxy
    vite_proxy >> Edge(color="#b4befe", label="2. CORS-free Request") >> github_oauth

print("Diagram configuration generated in 'taseki_architecture.png'")
