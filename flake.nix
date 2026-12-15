{
	description = "Esgourde";

	inputs = {
		nixpkgs.url = "github:nixos/nixpkgs?ref=nixpkgs-unstable";
	};

	outputs = { nixpkgs, ... }:
		let
			pkgs = import nixpkgs {
				system = "x86_64-linux";
			};

			# Runtime tools: enough to install the dependencies and run the
			# project with `make`. Docker itself comes from the system, since it
			# needs a daemon.
			runtime = [
				pkgs.nodejs_24
				pkgs.gnumake
			];
		in {
			devShells.x86_64-linux = {
				default = pkgs.mkShell {
					packages = runtime;
					shellHook = ''
						source ${pkgs.bash-completion}/share/bash-completion/bash_completion
					'';
				};
				dev = pkgs.mkShell {
					packages = runtime ++ [
						pkgs.gitleaks      # secrets in the repo and its history
						pkgs.k6            # load testing
						pkgs.ffmpeg        # audio conversion
						pkgs.postgresql_17 # psql client
						pkgs.redis         # redis-cli
						pkgs.jq
					];
					shellHook = ''
						source ${pkgs.bash-completion}/share/bash-completion/bash_completion
					'';
				};
			};
		};
}
