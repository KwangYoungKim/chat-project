package com.mychat.service;

import com.mychat.domain.ChatUser;
import com.mychat.repository.UserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public void register(String username, String password, String nickname) {
        ChatUser user = new ChatUser();
        user.setUsername(username);
        // 비밀번호 암호화 필수!
        user.setPassword(passwordEncoder.encode(password)); 
        user.setNickname(nickname);
        userRepository.save(user);
    }
}
