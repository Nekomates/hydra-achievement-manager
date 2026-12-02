fn main() {
    let target_os = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    let target_env = std::env::var("CARGO_CFG_TARGET_ENV").unwrap_or_default();

    if target_os == "linux" {
        // Keep runtime lookup at the executable directory and the Linux
        // bundle's Tauri resource directory (/usr/lib/Project HAM).
        println!("cargo:rustc-link-arg=-Wl,-rpath,$ORIGIN");
        println!("cargo:rustc-link-arg=-Wl,-rpath,$ORIGIN/../lib/Project HAM");
        copy_steam_runtime("libsteam_api.so", "linux");
    }

    if target_os == "windows" && target_env == "msvc" {
        // Steamworks is optional. Delay loading its DLL so a missing Steam
        // runtime cannot prevent the desktop app from starting.
        println!("cargo:rustc-link-arg-bins=/DELAYLOAD:steam_api64.dll");
        println!("cargo:rustc-link-lib=delayimp");
        copy_steam_runtime("steam_api64.dll", "windows");
    }

    tauri_build::build()
}

fn copy_steam_runtime(file_name: &str, platform: &str) {
    let out_dir =
        std::path::PathBuf::from(std::env::var_os("OUT_DIR").expect("OUT_DIR is set by Cargo"));
    let profile = std::env::var("PROFILE").expect("PROFILE is set by Cargo");
    let profile_dir = out_dir
        .ancestors()
        .find(|path| path.file_name().is_some_and(|name| name == profile.as_str()))
        .expect("Could not find Cargo's target profile directory from OUT_DIR");
    let steam_build_dir = profile_dir.join("build");

    let runtime = std::fs::read_dir(&steam_build_dir)
        .unwrap_or_else(|error| panic!("Could not inspect {}: {error}", steam_build_dir.display()))
        .flatten()
        .filter(|entry| {
            entry.file_type().is_ok_and(|kind| kind.is_dir())
                && entry
                    .file_name()
                    .to_string_lossy()
                    .starts_with("steamworks-sys")
        })
        .find_map(|entry| {
            let crate_build_dir = entry.path();
            let direct = crate_build_dir.join("out").join(file_name);
            if direct.is_file() {
                return Some(direct);
            }

            std::fs::read_dir(crate_build_dir)
                .ok()?
                .flatten()
                .map(|hash_dir| hash_dir.path().join("out").join(file_name))
                .find(|path| path.is_file())
        })
        .unwrap_or_else(|| panic!("steamworks-sys did not provide {file_name}"));

    let executable_runtime = profile_dir.join(file_name);
    std::fs::copy(&runtime, &executable_runtime).unwrap_or_else(|error| {
        panic!(
            "Could not copy Steam runtime next to the executable at {}: {error}",
            executable_runtime.display()
        )
    });

    let resource_dir = profile_dir.join(format!("ham-resources/{platform}"));
    std::fs::create_dir_all(&resource_dir)
        .unwrap_or_else(|error| panic!("Could not create {}: {error}", resource_dir.display()));

    let destination = resource_dir.join(file_name);
    std::fs::copy(&runtime, &destination).unwrap_or_else(|error| {
        panic!(
            "Could not copy Steam runtime from {} to {}: {error}",
            runtime.display(),
            destination.display()
        )
    });

    println!("cargo:rerun-if-changed={}", runtime.display());
}
