import Foundation
import Darwin

// Keep the private pair alive if the user closes the wallpaper UI first.
// The companion is bundled, small, and never restarts or reconnects.
final class SessionContinuity {
    private let lifetime = Pipe()

    init(reader:FileHandle, writer:FileHandle, helper:URL) throws {
        var actions:posix_spawn_file_actions_t?
        var attr:posix_spawnattr_t?
        posix_spawn_file_actions_init(&actions)
        posix_spawnattr_init(&attr)
        defer {
            posix_spawn_file_actions_destroy(&actions)
            posix_spawnattr_destroy(&attr)
        }
        let fds=[lifetime.fileHandleForReading,reader,writer].map{fcntl($0.fileDescriptor,F_DUPFD_CLOEXEC,10)}
        defer { for fd in fds where fd >= 0 {close(fd)} }
        guard fds.allSatisfy({$0 >= 0}),
            posix_spawnattr_setflags(&attr,Int16(POSIX_SPAWN_CLOEXEC_DEFAULT))==0,
            posix_spawn_file_actions_adddup2(&actions,fds[0],0)==0,
            posix_spawn_file_actions_adddup2(&actions,fds[1],3)==0,
            posix_spawn_file_actions_adddup2(&actions,fds[2],4)==0 else {
            throw DesktopConnection.LaunchError.pipe
        }
        let argv=[strdup(helper.path),nil]
        defer {free(argv[0])}
        var pid:pid_t=0
        let result=posix_spawn(&pid,helper.path,&actions,&attr,argv,[nil])
        guard result==0 else {throw DesktopConnection.LaunchError.spawn(result)}
        try? lifetime.fileHandleForReading.close()
        let helperPID=pid
        DispatchQueue.global(qos:.background).async {
            var status:Int32=0
            while waitpid(helperPID,&status,0) == -1 && errno == EINTR {}
        }
    }
    deinit {try? lifetime.fileHandleForWriting.close()}
}
