package com.mychat;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.mychat.domain.ChatUser;
import com.mychat.repository.UserRepository;

@SpringBootApplication
public class ChatApplication {
    public static void main(String[] args) {
        SpringApplication.run(ChatApplication.class, args);
    }
    @Bean
    CommandLineRunner initData(UserRepository userRepository, BCryptPasswordEncoder encoder) {
        return args -> {
        	if (userRepository.findByUsername("DragonKim").isEmpty()) { 
                ChatUser user = new ChatUser();
                user.setUsername("DragonKim");
                user.setPassword(encoder.encode("1234"));
                user.setNickname("Dragon");
                userRepository.save(user);
            }
        };
    }
    @Bean
    CommandLineRunner initAdmin(UserRepository userRepository, BCryptPasswordEncoder encoder) {
        return args -> {
            if (userRepository.findByUsername("admin").isEmpty()) {
                ChatUser admin = new ChatUser();
                admin.setUsername("admin");
                admin.setPassword(encoder.encode("admin1234")); // 관리자 비번
                admin.setNickname("관리자");
                admin.setEnabled(true); // 관리자는 즉시 승인 상태
                userRepository.save(admin);
            }
        };
    }
    
}